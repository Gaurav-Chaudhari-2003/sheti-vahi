/** Dates are local calendar days written as YYYY-MM-DD. Money is in rupees. */
export type Crop = {
  id: string;
  name: string;
  /** Tells two fields of the same crop apart. */
  plot: string;
  plantedOn: string;
  acres: number | null;
  plants: number | null;
  /** Set when the crop is finished; the day count stops here. */
  endedOn: string | null;
  createdAt: number;
  updatedAt: number;
};

export type ExtraBox = { id: string; label: string; note: string; amount: number };

export type Entry = {
  id: string;
  cropId: string;
  date: string;
  kind: string;
  item: string;
  reason: string;
  qty: number | null;
  unit: string;
  plants: number | null;
  workers: number | null;
  wage: number | null;
  remark: string;
  cost: number;
  extras: ExtraBox[];
  createdAt: number;
  updatedAt: number;
};

export type Sale = {
  id: string;
  cropId: string;
  date: string;
  item: string;
  qty: number | null;
  unit: string;
  rate: number | null;
  amount: number;
  remark: string;
  createdAt: number;
  updatedAt: number;
};
