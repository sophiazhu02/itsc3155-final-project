// Fills an empty local database with sample data for development.
// Run with: npm run db:seed   (after npm run db:migrate)
import bcrypt from "bcryptjs";
import { db } from "./database.js";

const DEMO_EMAIL = "demo@careersquare.dev";
const DEMO_PASSWORD = "password123";
// Added by hand in some local databases. Used as a second comment author
// when present; otherwise those comments go to the demo user.
const TEST_EMAIL = "test@charlotte.edu";

const companies = [
  { name: "Northline Bank", website: "https://example.com/northline" },
  { name: "Piedmont Health", website: "https://example.com/piedmont" },
  { name: "Queen City Robotics", website: "https://example.com/qcr" },
  { name: "Ardent Software", website: "https://example.com/ardent" },
  { name: "Harbor Analytics", website: "https://example.com/harbor" },
  { name: "Carolina Telecom", website: "https://example.com/carolina" },
];

const listings = [
  { company: "Northline Bank", title: "Software Engineer Intern, Summer 2027", city: "Charlotte", state: "NC", location: null, employment_type: "Internship" },
  { company: "Piedmont Health", title: "Data Analyst Intern", city: "Charlotte", state: "NC", location: null, employment_type: "Internship" },
  { company: "Queen City Robotics", title: "Embedded Software Intern", city: "Charlotte", state: "NC", location: null, employment_type: "Internship" },
  { company: "Ardent Software", title: "Frontend Developer Intern", city: null, state: null, location: "Remote", employment_type: "Internship" },
  { company: "Harbor Analytics", title: "Software Developer, New Grad 2027", city: "Raleigh", state: "NC", location: null, employment_type: "Full-time" },
  { company: "Carolina Telecom", title: "Cloud Support Co-op, Spring 2027", city: "Charlotte", state: "NC", location: null, employment_type: "Co-op" },
];

// [listing index, title, content]
const posts: [number, string, string][] = [
  [0, "OA timeline?", "Applied two weeks ago. Has anyone received the online assessment yet?"],
  [0, "Final round format", "Three back-to-back interviews: two technical, one behavioral."],
  [0, "Referral worth it?", "Did a referral speed things up for anyone?"],
  [1, "SQL questions", "The technical screen was mostly SQL joins and window functions."],
  [1, "Heard back", "Got an offer email last Friday, good luck everyone!"],
  [2, "C or C++?", "Does anyone know which language the coding round uses?"],
  [3, "Fully remote?", "Is this remote within the US only?"],
];

// [post index, author, content]
const comments: [number, "demo" | "test", string][] = [
  [0, "test", "Got mine 10 days after applying, so it should be soon."],
  [0, "demo", "Still waiting here too. Did yours have a deadline?"],
  [0, "test", "Yes, 7 days to finish it once the email arrives."],
  [1, "test", "Did they ask about system design in any of them?"],
  [1, "demo", "A little in the second technical, mostly API design."],
  [3, "test", "Were the window functions questions timed?"],
  [3, "demo", "About 45 minutes for four questions."],
  [3, "test", "Thanks, that helps a lot."],
  [5, "demo", "My recruiter said C, with some questions on pointers."],
  [5, "test", "Same for me, nothing C++ specific."],
];

async function seed() {
  const existing = await db
    .selectFrom("companies")
    .select("id")
    .limit(1)
    .executeTakeFirst();

  if (existing) {
    console.log("Database already has data, skipping seed.");
    return;
  }

  await db.transaction().execute(async (trx) => {
    const demoUser =
      (await trx
        .selectFrom("users")
        .select("id")
        .where("email", "=", DEMO_EMAIL)
        .executeTakeFirst()) ??
      (await trx
        .insertInto("users")
        .values({
          name: "Demo User",
          email: DEMO_EMAIL,
          password_hash: await bcrypt.hash(DEMO_PASSWORD, 10),
        })
        .returning("id")
        .executeTakeFirstOrThrow());

    const insertedCompanies = await trx
      .insertInto("companies")
      .values(companies)
      .returning(["id", "name"])
      .execute();
    const companyIds = new Map(insertedCompanies.map((c) => [c.name, c.id]));

    const insertedListings = await trx
      .insertInto("job_listings")
      .values(
        listings.map(({ company, ...listing }) => ({
          ...listing,
          company_id: companyIds.get(company)!,
          created_by: demoUser.id,
        })),
      )
      .returning("id")
      .execute();

    const insertedPosts = await trx
      .insertInto("posts")
      .values(
        posts.map(([listingIndex, title, content]) => ({
          user_id: demoUser.id,
          job_listing_id: insertedListings[listingIndex].id,
          title,
          content,
        })),
      )
      .returning("id")
      .execute();

    const testUser = await trx
      .selectFrom("users")
      .select("id")
      .where("email", "=", TEST_EMAIL)
      .executeTakeFirst();

    await trx
      .insertInto("comments")
      .values(
        comments.map(([postIndex, author, content]) => ({
          post_id: insertedPosts[postIndex].id,
          user_id: author === "test" && testUser ? testUser.id : demoUser.id,
          content,
        })),
      )
      .execute();
  });

  console.log(
    `Seeded ${companies.length} companies, ${listings.length} job listings, ${posts.length} posts and ${comments.length} comments.`,
  );
  console.log(`Demo login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
}

try {
  await seed();
} catch (error) {
  console.error("Seed failed:", error);
  process.exitCode = 1;
} finally {
  await db.destroy();
}
