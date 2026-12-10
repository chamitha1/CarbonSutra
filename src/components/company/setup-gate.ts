export const SETUP_PATH = "/setup";

/** Where a signed-in user should be sent, or null to stay. Returning users skip setup. */
export function setupRedirect(pathname: string, hasCompany: boolean): string | null {
  const onSetup = pathname === SETUP_PATH;
  if (!hasCompany) return onSetup ? null : SETUP_PATH;
  return onSetup ? "/" : null;
}
