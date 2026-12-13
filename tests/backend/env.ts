/** What the backend e2e tests are given: the seeded administrator, and
    where Mailpit answers. CI's `e2e-backend` job sets every one. */
function required(name: string): string {
  const value = process.env[name];
  if (!value)
    throw new Error(`${name} is not set; see playwright.backend.config.ts`);
  return value;
}

export const env = {
  get mailpit() {
    return process.env.MAILPIT_URL ?? "http://localhost:8025";
  },
  get adminName() {
    return required("FIRST_ADMIN_FAMILY_NAME");
  },
  get adminEmail() {
    return required("FIRST_ADMIN_EMAIL");
  },
  get adminPassword() {
    return required("FIRST_ADMIN_PASSWORD");
  },
};
