/** Who answers for the data of people, and where to write to them. Only whoever runs Techie can say it. */
export function controller(): { name: string; email: string } {
  const { CONTROLLER_NAME: name, CONTACT_EMAIL: email } = process.env;
  if (!name || !email) throw new Error('CONTROLLER_NAME and CONTACT_EMAIL must be set');
  return { name, email };
}
