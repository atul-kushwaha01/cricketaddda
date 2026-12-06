import { PrismaClient } from "@prisma/client";
import { mockDeep, DeepMockProxy } from "jest-mock-extended";

export type MockPrismaClient = DeepMockProxy<PrismaClient>;

const prismaMock = mockDeep<PrismaClient>() as unknown as MockPrismaClient;

jest.mock("../../utils/prisma", () => ({
  __esModule: true,
  default: prismaMock,
  prisma: prismaMock,
}));

// Mock Redis to prevent connection attempts during tests
jest.mock("../../utils/redis", () => ({
  __esModule: true,
  default: {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue("OK"),
    setex: jest.fn().mockResolvedValue("OK"),
    del: jest.fn().mockResolvedValue(1),
    connect: jest.fn().mockResolvedValue(undefined),
  },
  redis: {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue("OK"),
    setex: jest.fn().mockResolvedValue("OK"),
    del: jest.fn().mockResolvedValue(1),
    connect: jest.fn().mockResolvedValue(undefined),
  },
  redisPub: {
    publish: jest.fn().mockResolvedValue(0),
    connect: jest.fn().mockResolvedValue(undefined),
  },
  redisSub: {
    subscribe: jest.fn().mockResolvedValue(undefined),
    on: jest.fn(),
    connect: jest.fn().mockResolvedValue(undefined),
  },
}));

// Mock socket to prevent side effects
jest.mock("../../socket/index", () => ({
  __esModule: true,
  getIO: jest.fn(),
  setupSocketHandlers: jest.fn(),
  emitScoreUpdate: jest.fn(),
  emitMatchEvent: jest.fn(),
}));

export default prismaMock;
