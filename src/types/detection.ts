export type EquipmentHighlight = {
  id: string;
  equipment_name: string;
  description?: string;
  region: string;
  concern_level?: 'none' | 'minor' | 'serious';
  confirmed?: boolean;
  timestamp: number;
};
