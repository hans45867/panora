// Step-by-step setup guides shown on the magic link for connectors that need an
// admin to create credentials (no "log in and allow" redirect). Keyed by provider slug.

export type SetupField = {
  label: string;
  help: string;
  placeholder?: string;
  secret?: boolean;
};

export type AdminSetupGuide = {
  systemName: string;
  // Who usually has to do this, in plain words
  adminRole: string;
  // Rough time, so the admin knows what to expect
  duration: string;
  steps: string[];
  fields: Record<string, SetupField>;
};

export const ADMIN_SETUP_GUIDES: Record<string, AdminSetupGuide> = {
  workday: {
    systemName: "Workday",
    adminRole: "your Workday administrator (often IT or HR systems)",
    duration: "about 15–20 minutes",
    steps: [
      'Search for the task "Create Integration System User" and create a user for this connection, e.g. ISU_ScoutM8. Tick "Do Not Allow UI Sessions".',
      'Create a security group of type "Integration System Security Group (Unconstrained)" and add that user to it.',
      'Use "Maintain Permissions for Security Group" to give the group View (Get) access to the Recruiting domains for job requisitions, candidates and job applications. Add Modify (Put) if ScoutM8 should add candidates. Then run "Activate Pending Security Policy Changes".',
      'Search for "Register API Client for Integrations". Name it ScoutM8, tick "Non-Expiring Refresh Tokens", and choose the scope (functional area) "Recruiting" (add "Staffing" if job requisitions are refused).',
      'Search for "Manage Refresh Tokens for Integrations", select the user from step 1, and click "Generate New Refresh Token".',
      'Open "View API Clients", then copy the details into the fields below.',
    ],
    fields: {
      host: {
        label: "Workday host",
        help: 'From "View API Clients" → Workday REST API Endpoint: the part after https:// and before the first /.',
        placeholder: "e.g. wd2-impl-services1.workday.com",
      },
      tenant: {
        label: "Tenant name",
        help: 'The word after /ccx/oauth2/ in the Token Endpoint on "View API Clients".',
        placeholder: "e.g. acme_preview",
      },
      client_id: {
        label: "Client ID",
        help: 'Shown on the API client you registered in step 4 ("View API Clients").',
      },
      client_secret: {
        label: "Client secret",
        help: "Shown only once, when the API client is registered in step 4.",
        secret: true,
      },
      refresh_token: {
        label: "Refresh token",
        help: "The token generated in step 5.",
        secret: true,
      },
    },
  },
  greenhouse: {
    systemName: "Greenhouse",
    adminRole: "a Greenhouse Site Admin",
    duration: "about 5 minutes",
    steps: [
      "In Greenhouse, go to Configure → Dev Center → API Credentials.",
      'Click "Create new API credentials" and choose "Harvest V3 (OAuth)". Name it ScoutM8.',
      "Allow these permissions: list candidates, create candidates, list jobs and list applications.",
      "Save, then copy the Client ID and Client secret into the fields below. The secret is shown only once.",
    ],
    fields: {
      client_id: {
        label: "Client ID",
        help: "From the API credential you just created.",
      },
      client_secret: {
        label: "Client secret",
        help: "Shown only once, right after you create the credential.",
        secret: true,
      },
    },
  },
};

/** A link that opens this magic link straight on the given provider's form. */
export function adminShareLink(provider: string): string {
  if (typeof window === "undefined") return "";
  const url = new URL(window.location.href);
  url.searchParams.set("provider", provider);
  return url.toString();
}

export function adminShareMessage(provider: string): string {
  const guide = ADMIN_SETUP_GUIDES[provider];
  const name = guide?.systemName ?? provider;
  return [
    "Hi,",
    "",
    `We're connecting our ${name} to ScoutM8 so our recruiting data syncs automatically. Could you complete the one-time setup on this secure link? It shows step-by-step instructions and where to enter the details (${guide?.duration ?? "a few minutes"}):`,
    "",
    adminShareLink(provider),
    "",
    "The link is private to our company, so please don't forward it outside the team.",
    "",
    "Thanks!",
  ].join("\n");
}
