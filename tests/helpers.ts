import request from "supertest";
import { app } from "../src/app.js";

export const testUser = {
  name: "Test User",
  email: "test@example.com",
  password: "password123",
};

export async function createAuthenticatedUser(
  user = testUser
) {
  const agent = request.agent(app);

  const response = await agent
    .post("/api/users")
    .send(user)
    .expect(201);

  await agent
    .post("/api/auth/login")
    .send({
      email: user.email,
      password: user.password,
    })
    .expect(200);

  return {
    agent,
    user: response.body,
  };
}

export async function createTestListing(
  agent: Awaited<ReturnType<typeof createAuthenticatedUser>>["agent"]
) {
  const response = await agent
    .post("/api/job-listings")
    .send({
      company_name: "Test Company",
      title: "Data Analyst Intern",
      location: "Charlotte, NC",
      employment_type: "Internship",
    })
    .expect(201);

  return response.body;
}