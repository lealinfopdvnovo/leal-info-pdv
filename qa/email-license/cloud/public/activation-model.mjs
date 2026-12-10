export const bindingMode = "email-serial-v1";
export function normalizeEmail(input) {
  const email = input.trim().toLowerCase();
  if (email.length > 254 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/.test(email))
    throw new Error("Informe o e-mail cadastrado na licença.");
  return email;
}
export function normalizeSerial(input) {
  const serial = input.trim().toUpperCase();
  if (!/^LEAL-(?:[0-9A-F]{8}-){3}[0-9A-F]{8}$/.test(serial)) throw new Error("Confira o serial da licença.");
  return serial;
}
export function newSerial() {
  const hex = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, "0")).join("").toUpperCase();
  return "LEAL-" + hex.match(/.{8}/g).join("-");
}
export async function fingerprint(email, serial) {
  const bytes = new TextEncoder().encode("LEAL-EMAIL-SERIAL-V1\n" + normalizeEmail(email) + "\n" + normalizeSerial(serial));
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map(x => x.toString(16).padStart(2, "0")).join("");
}
