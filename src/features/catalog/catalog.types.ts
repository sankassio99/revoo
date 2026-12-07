export type ServiceItem = {
  id: string;
  name: string;
  durationMinutes: number;
  priceMinorUnits: number;
  status: "active" | "inactive";
};

export type ProfessionalItem = {
  id: string;
  name: string;
  serviceIds: string[];
  status: "active" | "inactive";
};
