export const DEMO_EMAIL = "manager@khoflow.vn";
export const DEMO_PASSWORD = "demo12345";
export const DEMO_SESSION_KEY = "khoflow.demo.session";

export function authenticateDemo(email: string, password: string) {
  return email.trim().toLowerCase() === DEMO_EMAIL && password === DEMO_PASSWORD;
}

