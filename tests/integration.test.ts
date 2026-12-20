import { describe, it, expect, beforeEach, afterAll } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { hookQueue, redisClient } from "../src/queue/hookQueue.js";

describe("Webhook Engine Integration", () => {
  beforeEach(async () => {
    await prisma.eventLog.deleteMany();
    await prisma.event.deleteMany();
    await prisma.endpoint.deleteMany();
    await redisClient.flushdb();
  });

  afterAll(async () => {
    await hookQueue.close();
    await redisClient.quit();
    await prisma.$disconnect();
  });

  it("registers an endpoint, ingests an event, and pushes a job to Redis", async () => {
    // 1. Arrange: Register an endpoint
    const epRes = await request(app)
      .post("/api/endpoints")
      .send({
        destUrl: "http://localhost:9999/hook",
        subscribedTo: ["order.created"],
      });

    expect(epRes.status).toBe(201);

    const evtRes = await request(app)
      .post("/api/events")
      .send({
        id: "evt_1",
        eventType: "order.created",
        payload: { amount: 100 },
      });

    expect(evtRes.status).toBe(202);
    expect(evtRes.body.queuedDeliveries).toBe(1);

    const waitingJobs = await hookQueue.getWaiting();
    expect(waitingJobs).toHaveLength(1);
    expect(waitingJobs[0]?.data.eventId).toBe("evt_1");

    const evtResResend = await request(app)
      .post("/api/events")
      .send({
        id: "evt_1",
        eventType: "order.created",
        payload: { amount: 100 },
      });
    expect(evtResResend.status).toBe(200);
    const waitingJobsAtferResend = await hookQueue.getWaiting();
    expect(waitingJobs).toHaveLength(1);
  });

  it("retries a single event only when the endpoint is active", async () => {
    const endpoint = await prisma.endpoint.create({
      data: {
        destUrl: "http://localhost:9999/hook",
        secret: "whsec_test",
        subscribedTo: ["order.created"],
        isActive: true,
      },
    });
    const event = await prisma.event.create({
      data: {
        id: "evt_retry_1",
        eventType: "order.created",
        payload: { amount: 250 },
      },
    });

    const okRes = await request(app)
      .post(`/api/events/${event.id}/retry`)
      .send({ id: endpoint.id });

    expect(okRes.status).toBe(202);
    expect(await hookQueue.getWaiting()).toHaveLength(1);

    await prisma.endpoint.update({
      where: { id: endpoint.id },
      data: { isActive: false },
    });

    const disabledRes = await request(app)
      .post(`/api/events/${event.id}/retry`)
      .send({ id: endpoint.id });

    expect(disabledRes.status).toBe(400);
    expect(await hookQueue.getWaiting()).toHaveLength(1);
  });

  it("replays only failed events that never succeeded in the time window", async () => {
    const endpoint = await prisma.endpoint.create({
      data: {
        destUrl: "http://localhost:9999/hook",
        secret: "whsec_test",
        subscribedTo: ["order.created"],
        isActive: true,
      },
    });

    await prisma.event.createMany({
      data: [
        { id: "evt_fail", eventType: "order.created", payload: { n: 1 } },
        { id: "evt_ok", eventType: "order.created", payload: { n: 2 } },
      ],
    });

    await prisma.eventLog.createMany({
      data: [
        {
          eventId: "evt_fail",
          endpointId: endpoint.id,
          statusCode: 500,
          responseTime: 10,
          status: "FAILED",
          attempt: 1,
        },
        {
          eventId: "evt_ok",
          endpointId: endpoint.id,
          statusCode: 500,
          responseTime: 10,
          status: "FAILED",
          attempt: 1,
        },
        {
          eventId: "evt_ok",
          endpointId: endpoint.id,
          statusCode: 200,
          responseTime: 12,
          status: "SUCCESS",
          attempt: 2,
        },
      ],
    });

    const startDate = new Date(Date.now() - 60_000).toISOString();
    const endDate = new Date(Date.now() + 60_000).toISOString();

    const res = await request(app)
      .post(`/api/endpoints/${endpoint.id}/replays`)
      .send({ startDate, endDate });

    expect(res.status).toBe(202);
    expect(res.body.queuedDeliveries).toBe(1);

    const waiting = await hookQueue.getWaiting();
    expect(waiting).toHaveLength(1);
    expect(waiting[0]?.data.eventId).toBe("evt_fail");
  });

  it("recovers a disabled endpoint and clears its Redis failure counter", async () => {
    const endpoint = await prisma.endpoint.create({
      data: {
        destUrl: "http://localhost:9999/hook",
        secret: "whsec_test",
        subscribedTo: ["order.created"],
        isActive: false,
      },
    });
    await redisClient.set(`failure:${endpoint.id}`, "9");

    const res = await request(app).patch(
      `/api/endpoints/${endpoint.id}/recover`,
    );

    expect(res.status).toBe(200);

    const updated = await prisma.endpoint.findUnique({
      where: { id: endpoint.id },
    });
    expect(updated?.isActive).toBe(true);
    expect(await redisClient.get(`failure:${endpoint.id}`)).toBeNull();
  });
});
