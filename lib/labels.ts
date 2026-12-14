export const CLIENT_STATUS = {
  NEW: "New",
  DEMO_CREATED: "Demo Created",
  PROPOSAL_READY: "Proposal Ready",
  SENT: "Sent",
  RESPONDED: "Responded",
  INTERESTED: "Interested",
  CONVERTED: "Converted",
  REJECTED: "Rejected",
} as const;

export const DEPLOYMENT_STATUS = {
  NOT_DEPLOYED: "Not deployed",
  DEPLOYING: "Deploying",
  LIVE: "Live",
  FAILED: "Failed",
} as const;
