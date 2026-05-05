export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';

export const BLOOD_GROUPS: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export type UserRole = 'donor' | 'recipient';

export type RequestStatus = 'open' | 'matched' | 'fulfilled' | 'unfulfilled';

export type UrgencyLevel = 'critical' | 'urgent' | 'normal';

export const URGENCY_SCORES: Record<UrgencyLevel, number> = {
  critical: 100,
  urgent: 60,
  normal: 20,
};

export const COOLDOWN_DAYS = 90;
export const MATCH_CANCEL_WINDOW_MINUTES = 30;

export const NOTIFICATION_TIERS = [
  { radiusKm: 5,   delayMinutes: 0   },
  { radiusKm: 15,  delayMinutes: 15  },
  { radiusKm: 50,  delayMinutes: 60  },
  { radiusKm: 9999, delayMinutes: 180 }, // region-wide
] as const;

export interface KeralaHospital {
  name: string;
  city: string;
  district: string;
}

export const KERALA_HOSPITALS: KeralaHospital[] = [
  // Thiruvananthapuram
  { name: 'Government Medical College, Thiruvananthapuram', city: 'Thiruvananthapuram', district: 'Thiruvananthapuram' },
  { name: 'KIMSHEALTH', city: 'Thiruvananthapuram', district: 'Thiruvananthapuram' },
  { name: 'Ananthapuri Hospitals & Research Institute', city: 'Thiruvananthapuram', district: 'Thiruvananthapuram' },
  { name: 'SUT Hospital', city: 'Thiruvananthapuram', district: 'Thiruvananthapuram' },
  { name: 'Sree Chitra Tirunal Institute for Medical Sciences (SCTIMST)', city: 'Thiruvananthapuram', district: 'Thiruvananthapuram' },
  { name: 'Cosmopolitan Hospital', city: 'Thiruvananthapuram', district: 'Thiruvananthapuram' },
  { name: 'NIMS Medicity', city: 'Thiruvananthapuram', district: 'Thiruvananthapuram' },
  { name: 'SK Hospital', city: 'Thiruvananthapuram', district: 'Thiruvananthapuram' },
  { name: 'PRS Hospital', city: 'Thiruvananthapuram', district: 'Thiruvananthapuram' },
  { name: 'General Hospital, Thiruvananthapuram', city: 'Thiruvananthapuram', district: 'Thiruvananthapuram' },

  // Kollam
  { name: 'Government Medical College, Kollam (Parippally)', city: 'Parippally', district: 'Kollam' },
  { name: 'Bishop Benziger Hospital', city: 'Kollam', district: 'Kollam' },
  { name: 'Holy Cross Hospital', city: 'Kollam', district: 'Kollam' },
  { name: 'Travancore Medicity', city: 'Kollam', district: 'Kollam' },
  { name: 'Upasana Hospital', city: 'Kollam', district: 'Kollam' },

  // Pathanamthitta
  { name: 'Pushpagiri Medical College Hospital', city: 'Thiruvalla', district: 'Pathanamthitta' },
  { name: 'Believers Church Medical College Hospital', city: 'Thiruvalla', district: 'Pathanamthitta' },
  { name: 'Mar Sleeva Medicity', city: 'Cherpunkal', district: 'Pathanamthitta' },
  { name: 'St Gregorios Medical Mission Hospital', city: 'Parumala', district: 'Pathanamthitta' },

  // Alappuzha
  { name: 'Government T.D. Medical College, Alappuzha', city: 'Alappuzha', district: 'Alappuzha' },
  { name: 'Vandanam Medical College', city: 'Vandanam', district: 'Alappuzha' },

  // Kottayam
  { name: 'Government Medical College, Kottayam', city: 'Kottayam', district: 'Kottayam' },
  { name: 'Caritas Hospital', city: 'Kottayam', district: 'Kottayam' },
  { name: 'Bharath Hospital', city: 'Kottayam', district: 'Kottayam' },
  { name: 'Mar Sleeva Medicity Palai', city: 'Palai', district: 'Kottayam' },

  // Idukki
  { name: 'Government Medical College, Idukki', city: 'Idukki', district: 'Idukki' },
  { name: 'Holy Family Hospital, Muttom', city: 'Muttom', district: 'Idukki' },

  // Ernakulam (Kochi)
  { name: 'Government Medical College, Ernakulam', city: 'Kochi', district: 'Ernakulam' },
  { name: 'Amrita Institute of Medical Sciences (AIMS)', city: 'Kochi', district: 'Ernakulam' },
  { name: 'Aster Medcity', city: 'Kochi', district: 'Ernakulam' },
  { name: 'VPS Lakeshore Hospital', city: 'Kochi', district: 'Ernakulam' },
  { name: 'Lourdes Hospital', city: 'Kochi', district: 'Ernakulam' },
  { name: 'Lisie Hospital', city: 'Kochi', district: 'Ernakulam' },
  { name: 'Specialists Hospital', city: 'Kochi', district: 'Ernakulam' },
  { name: 'Renai Medicity', city: 'Kochi', district: 'Ernakulam' },
  { name: 'Medical Trust Hospital', city: 'Kochi', district: 'Ernakulam' },
  { name: 'Rajagiri Hospital', city: 'Aluva', district: 'Ernakulam' },
  { name: 'Sunrise Hospital', city: 'Kochi', district: 'Ernakulam' },
  { name: 'PVS Memorial Hospital', city: 'Kochi', district: 'Ernakulam' },
  { name: 'General Hospital, Ernakulam', city: 'Kochi', district: 'Ernakulam' },

  // Thrissur
  { name: 'Government Medical College, Thrissur', city: 'Thrissur', district: 'Thrissur' },
  { name: 'Jubilee Mission Medical College', city: 'Thrissur', district: 'Thrissur' },
  { name: 'Amala Institute of Medical Sciences', city: 'Thrissur', district: 'Thrissur' },
  { name: 'West Fort Hospital', city: 'Thrissur', district: 'Thrissur' },
  { name: 'Aswini Hospital', city: 'Thrissur', district: 'Thrissur' },
  { name: 'Daya General Hospital', city: 'Thrissur', district: 'Thrissur' },
  { name: 'Mother Hospital', city: 'Thrissur', district: 'Thrissur' },

  // Palakkad
  { name: 'District Hospital, Palakkad', city: 'Palakkad', district: 'Palakkad' },
  { name: 'Karuna Medical College Hospital', city: 'Vilayodi', district: 'Palakkad' },
  { name: 'Welcare Hospital', city: 'Palakkad', district: 'Palakkad' },

  // Malappuram
  { name: 'Government Medical College, Manjeri', city: 'Manjeri', district: 'Malappuram' },
  { name: 'Aster MIMS, Manjeri', city: 'Manjeri', district: 'Malappuram' },
  { name: 'Al Shifa Hospital', city: 'Perinthalmanna', district: 'Malappuram' },
  { name: 'Almas Hospital', city: 'Kottakkal', district: 'Malappuram' },
  { name: 'Government District Hospital, Tirur', city: 'Tirur', district: 'Malappuram' },

  // Kozhikode
  { name: 'Government Medical College, Kozhikode', city: 'Kozhikode', district: 'Kozhikode' },
  { name: 'Aster MIMS, Kozhikode', city: 'Kozhikode', district: 'Kozhikode' },
  { name: 'Baby Memorial Hospital', city: 'Kozhikode', district: 'Kozhikode' },
  { name: 'KMCT Medical College', city: 'Mukkam', district: 'Kozhikode' },
  { name: 'Iqraa International Hospital', city: 'Kozhikode', district: 'Kozhikode' },
  { name: 'Starcare Hospital', city: 'Kozhikode', district: 'Kozhikode' },
  { name: 'PVS Hospital', city: 'Kozhikode', district: 'Kozhikode' },
  { name: 'Meitra Hospital', city: 'Kozhikode', district: 'Kozhikode' },
  { name: 'National Hospital', city: 'Kozhikode', district: 'Kozhikode' },

  // Wayanad
  { name: 'Government Medical College, Wayanad', city: 'Mananthavady', district: 'Wayanad' },
  { name: 'DM WIMS', city: 'Meppadi', district: 'Wayanad' },

  // Kannur
  { name: 'Government Medical College, Pariyaram (Kannur)', city: 'Pariyaram', district: 'Kannur' },
  { name: 'Aster MIMS, Kannur', city: 'Kannur', district: 'Kannur' },
  { name: 'AKG Memorial Hospital', city: 'Kannur', district: 'Kannur' },
  { name: 'Indiana Hospital', city: 'Kannur', district: 'Kannur' },
  { name: 'Koyili Hospital', city: 'Kannur', district: 'Kannur' },

  // Kasaragod
  { name: 'Government District Hospital, Kasaragod', city: 'Kasaragod', district: 'Kasaragod' },
  { name: 'General Hospital, Kanhangad', city: 'Kanhangad', district: 'Kasaragod' },
];
