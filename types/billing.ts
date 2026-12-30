export type BillingInvoice = {
  id: string;
  number: string | null;
  subscription_id: string | null;
  status: string;
  payment_status: string;
  currency: string;
  total_cents: number;
  paid_cents: number;
  remaining_cents: number;
  created_at: string | null;
  due_at: string | null;
  paid_at: string | null;
  payment_url: string | null;
};

export type AccessStatus = "active" | "payment_due" | "restricted" | "unlimited" | "extended" | "blocked";

export type MachineAccess = {
  mode: "auto" | "manual";
  status: AccessStatus;
  auto_status: "active" | "payment_due" | "restricted";
  reason: "invoice" | "expired" | null;
  since: string | null;
  restrict_at: string | null;
  until: string | null;
  owed_cents: number;
  payment_url: string | null;
};

export type BillingSubscription = {
  machine_id: number;
  access?: MachineAccess;
  machine_nickname?: string | null;
  machine_title: string | null;
  machine_serial_number?: string | null;
  plan_configured?: boolean;
  payment_amount_cents?: number | null;
  invoices?: BillingInvoice[];
  stripe_cancel_at_period_end?: boolean;
  stripe_current_period_end?: string | null;
  stripe_resume_at?: string | null;
  machine_type: string | null;
  subscription_id: number | null;
  starts_at: string | null;
  ends_at: string | null;
  paid_until?: string | null;
  access_source?: "admin" | "manual" | "stripe" | null;
  remaining_days: number | null;
  payment_url: string | null;
  monthly_price_cents: number | null;
  billing_provider: "manual" | "stripe";
  stripe_status: string | null;
  payment_status: string | null;
  status: string;
};

export type ClientBilling = {
  account_charges?: AccountCharge[];
  /** False inside a support cabinet, where product changes are never refused. */
  restrictions_enforced?: boolean;
  client_id: number;
  currency: string;
  as_of: string;
  balance_cents: number;
  credit_cents: number;
  debt_cents: number;
  subscriptions: BillingSubscription[];
  stripe: {
    test_mode: boolean;
    enabled: boolean;
    linked: boolean;
    payment_status: string;
    open_balance_cents: number;
    last_synced_at: string | null;
    invoices: BillingInvoice[];
  };
};

export type AccountCharge = {
  id: number;
  description: string;
  amount_cents: number;
  currency: string;
  frequency: "once" | "monthly" | "yearly";
  due_days: number;
  status: string;
  payment_status: string;
  outstanding_cents: number;
  renewal_canceled: boolean;
  next_invoice_at: string | null;
  created_at: string | null;
  last_synced_at: string | null;
  invoices: BillingInvoice[];
};
