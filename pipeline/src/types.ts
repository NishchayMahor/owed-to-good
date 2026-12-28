/** One owner line of a California SCO unclaimed property file. Jointly owned property repeats propertyId. */
export type ScoRecord = {
  propertyId: string;
  ownerName: string;
  ownerAddress: string | null;
  city: string | null;
  zip5: string | null;
  amount: number | null;
  shares: number | null;
  propertyType: string;
  holderName: string;
};

/** One organization in the IRS Exempt Organizations Business Master File. */
export type EoOrg = {
  ein: string;
  name: string;
  city: string;
  zip5: string;
  ntee: string | null;
  subsection: string;
};
