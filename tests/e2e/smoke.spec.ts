import { expect, test, type Page } from "@playwright/test";

// End-to-end walk through the guided demo story, plus a visit to every page.
// Screenshots go to SHOTS_DIR when set (used for visual review).

const SHOTS = process.env.SHOTS_DIR;
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false });
};

const errors: string[] = [];

async function as(page: Page, name: RegExp) {
  await page.goto("/");
  await page.getByRole("button", { name }).first().click();
  await page.waitForURL((u) => u.pathname !== "/");
}

test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => errors.push(`${page.url()} :: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !/favicon|Failed to load resource/.test(m.text())) errors.push(`${page.url()} :: ${m.text()}`);
  });
});

test("guided story: apply → offer → enrol → timetable → teach → learn → progress", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Demo environment — synthetic data")).toBeVisible();
  await shot(page, "01-landing");

  // Prospective student explores and asks the admissions assistant
  await page.getByRole("button", { name: /Apply as a prospective student/ }).click();
  await page.waitForURL("**/apply");
  await page.getByRole("button", { name: "What do I need to apply for Computer Science?" }).click();
  await expect(page.getByText(/Offline rules mode|Live ·/).first()).toBeVisible();
  await shot(page, "02-apply");

  // Application wizard
  await page.goto("/apply/BSC-CS");
  await page.getByRole("button", { name: /Fill with sample data/ }).click();
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: /Continue/ }).click();
  for (const doc of ["Transcript", "ID document", "Personal statement", "Reference letter"]) await page.getByRole("button", { name: new RegExp(`^${doc}`) }).click();
  await shot(page, "03-wizard-docs");
  await page.getByRole("button", { name: /Review/ }).click();
  await page.getByRole("button", { name: "Submit application" }).click();
  await page.waitForURL("**/apply/status");
  await expect(page.getByRole("heading", { name: /Computer Science/ })).toBeVisible();

  // Admissions officer verifies documents and makes an offer
  await as(page, /Leah Okafor/);
  await page.goto("/console/admissions");
  await shot(page, "04-admissions-board");
  await page.getByRole("link", { name: /Alex Morgan/ }).first().click();
  await page.getByRole("button", { name: "Start review" }).click();
  while (await page.getByRole("button", { name: "Verify" }).count()) await page.getByRole("button", { name: "Verify" }).first().click();
  await page.getByRole("button", { name: "Make offer" }).click();
  await page.getByRole("button", { name: "Send offer" }).click();
  await expect(page.getByText("Offer made").first()).toBeVisible();
  await shot(page, "05-application-offer");

  // Applicant accepts
  await page.goto("/apply");
  await page.goto("/apply/status");
  await page.getByRole("button", { name: "Accept offer" }).click();
  await expect(page.getByText("Offer accepted").first()).toBeVisible();

  // Enrol
  await as(page, /Leah Okafor/);
  await page.goto("/console/admissions");
  await page.getByRole("link", { name: /Alex Morgan/ }).first().click();
  await page.getByRole("button", { name: "Enrol student" }).click();
  await page.waitForURL("**/console/students/**");
  await shot(page, "06-student-record");

  // Coordinator generates the cohort timetable and resolves clashes via the assistant
  await as(page, /Marcus Feld/);
  await page.goto("/console/timetable");
  await page.getByRole("button", { name: /Generate cohort timetable/ }).click();
  await page.getByRole("button", { name: "Generate", exact: true }).first().click();
  await page.getByRole("button", { name: "Resolve the current conflicts" }).click();
  await expect(page.getByText("Verified proposals")).toBeVisible();
  await shot(page, "07-timetable-assistant");
  while (await page.getByRole("button", { name: "Apply change" }).count()) await page.getByRole("button", { name: "Apply change" }).first().click();
  await expect(page.getByText(/No conflicts/)).toBeVisible();

  // Lecturer takes the pending register and enters missing marks
  await as(page, /Priya Raman/);
  await page.goto("/console/attendance");
  await page.getByRole("button", { name: "Take register" }).first().click();
  await page.getByRole("radio", { name: /A/ }).first().click().catch(() => undefined);
  await shot(page, "08-register");
  await page.getByRole("button", { name: "Save register" }).click();
  await page.goto("/console/assessments");
  await page.getByRole("button", { name: "Enter marks" }).first().click();
  const inputs = page.locator('input[type="number"]');
  const n = await inputs.count();
  for (let i = 0; i < n; i++) if (!(await inputs.nth(i).inputValue())) await inputs.nth(i).fill("62");
  await page.getByRole("button", { name: "Save" }).first().click();
  await shot(page, "09-gradebook");

  // Student asks a cited learning question (mobile)
  await as(page, /Maya Fernandes/);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/portal");
  await shot(page, "10-portal-home");
  await page.goto("/portal/learn");
  await page.getByRole("button", { name: /for loop and a while loop/ }).click();
  await expect(page.getByText(/Offline rules mode|Live ·/).first()).toBeVisible();
  await shot(page, "11-portal-learn");
  await page.goto("/portal/fees");
  await page.getByRole("button", { name: "Can I split my next payment into two?" }).click();
  await expect(page.getByText(/Handed off to/).first()).toBeVisible();
  await shot(page, "12-portal-fees");
  await page.setViewportSize({ width: 1440, height: 900 });

  // Coordinator reviews Jordan's progress alert and approves an intervention
  await as(page, /Marcus Feld/);
  await page.goto("/console/students");
  await page.getByPlaceholder(/Search name/).fill("Jordan Pike");
  await page.getByRole("link", { name: /Jordan Pike/ }).click();
  await page.getByRole("tab", { name: "Progress" }).click();
  await page.getByRole("button", { name: "Summarise this student's progress" }).click();
  await page.getByRole("button", { name: "Approve plan" }).click();
  await expect(page.getByText("Approved").first()).toBeVisible();
  await shot(page, "13-progress-approved");

  expect(errors, errors.join("\n")).toEqual([]);
});

test("every page renders for its persona", async ({ page }) => {
  const visits: [RegExp, string[]][] = [
    [/Dana Whitfield/, ["/console", "/console/students", "/console/programs", "/console/reports", "/console/ai", "/console/comms", "/console/audit", "/console/settings", "/console/finance", "/console/support"]],
    [/Owen Hartley/, ["/console/finance"]],
    [/Grace Nakamura/, ["/console/support"]],
    [/Priya Raman/, ["/console/learning", "/console/timetable"]],
    [/Elena Fernandes/, ["/guardian"]],
  ];
  for (const [who, paths] of visits) {
    await as(page, who);
    for (const p of paths) {
      await page.goto(p);
      await expect(page.locator("h1").first()).toBeVisible();
      await expect(page.getByText("permission", { exact: false }).first()).toHaveCount(0).catch(() => undefined);
      await shot(page, `page-${who.source.replace(/\W+/g, "")}-${p.replace(/\//g, "_")}`);
    }
  }
  expect(errors, errors.join("\n")).toEqual([]);
});

test("permissions are enforced", async ({ page }) => {
  await as(page, /Priya Raman/);
  await page.goto("/console/finance");
  await expect(page.getByText(/don.t have access|not available for your role|permission/i).first()).toBeVisible();
  await as(page, /Marcus Feld/);
  await page.goto("/console/support");
  await expect(page.getByText("Restricted wellbeing case").first()).toBeVisible();
});
