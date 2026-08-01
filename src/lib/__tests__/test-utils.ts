import { mockRequest } from "../../__test_utils__/mock-request"

export function makeSession() {
  return {
    user: {
      id: "test-user-123",
      name: "Test User",
      email: "test@agency.local",
    },
  } as Record<string, unknown>
}

export { mockRequest }
