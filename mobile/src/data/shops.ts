/**
 * ProMaster-friendly repair shops, from the ProMasters Only list (Dec 2026).
 * Coordinates were looked up once from each address (US Census geocoder;
 * ArcGIS for six it could not match, OpenStreetMap for the Canadian shop),
 * so distance sorting needs no network. Edit by hand: keep ids unique and
 * add lat/lon for any new shop.
 */

export interface Shop {
  id: string;
  name: string;
  street: string;
  city: string;
  /** US state or Canadian province code. */
  region: string;
  /** ZIP or postal code; empty when unknown. */
  postal: string;
  country: 'US' | 'CA';
  lat: number;
  lon: number;
  kipApproved: boolean;
  phone?: string;
  email?: string;
  note?: string;
}

export const SHOPS: readonly Shop[] = [
  { id: 's01', name: "Pyro'z Mechanic & Vivid Customs", street: "1055 W Broadway Rd", city: "Mesa", region: "AZ", postal: "85210", country: 'US', lat: 33.40762, lon: -111.85352, kipApproved: true, phone: "(623) 383-5315" },
  { id: 's02', name: "4V Auto Tech", street: "68375 Ramon Rd, Unit 5&6", city: "Cathedral City", region: "CA", postal: "92234", country: 'US', lat: 33.81587, lon: -116.46931, kipApproved: false },
  { id: 's03', name: "Autotek Services", street: "4299 Peralta Blvd A", city: "Fremont", region: "CA", postal: "94536", country: 'US', lat: 37.55479, lon: -122.00952, kipApproved: false, phone: "(510) 790-1492" },
  { id: 's04', name: "Main Street Auto Repair", street: "2040 N Main St STE 2", city: "Walnut Creek", region: "CA", postal: "94596", country: 'US', lat: 37.90786, lon: -122.06478, kipApproved: false, phone: "(925) 945-0691" },
  { id: 's05', name: "Larsen's Automotive", street: "1015 W 6th St", city: "Pueblo", region: "CO", postal: "81003", country: 'US', lat: 38.27229, lon: -104.61908, kipApproved: false, phone: "(719) 543-0218" },
  { id: 's06', name: "239 Mechanics", street: "745 NE 19th Place", city: "Cape Coral", region: "FL", postal: "33909", country: 'US', lat: 26.66502, lon: -81.93346, kipApproved: true, phone: "(239) 888-2520" },
  { id: 's07', name: "JAXSPEC", street: "9137 Free Ave", city: "Jacksonville", region: "FL", postal: "32211", country: 'US', lat: 30.3193, lon: -81.56108, kipApproved: false, phone: "(904) 330-0798" },
  { id: 's08', name: "Motorcity Mechanic", street: "3896 Wrightsboro Rd Suite A", city: "Augusta", region: "GA", postal: "30909", country: 'US', lat: 33.47035, lon: -82.11898, kipApproved: true, phone: "(706) 426-3306" },
  { id: 's09', name: "Route 22 Auto", street: "93 County Road", city: "Westbrook", region: "ME", postal: "04092", country: 'US', lat: 43.65057, lon: -70.34468, kipApproved: false, phone: "(207) 210-6622" },
  { id: 's10', name: "DSP Fleet Auto Services", street: "23 Hillside Ave", city: "Saugus", region: "MA", postal: "01906", country: 'US', lat: 42.45127, lon: -71.00147, kipApproved: false, phone: "(781) 520-2404", email: "MyronMFleet@Gmail.com", note: "DSP-FleetAutoServices.com" },
  { id: 's11', name: "Kwick Automotive", street: "541 E Huron River Dr", city: "Belleville", region: "MI", postal: "48111", country: 'US', lat: 42.20933, lon: -83.4775, kipApproved: false, phone: "(734) 391-8218" },
  { id: 's12', name: "Ted and Earl's", street: "285 Dunn St", city: "Plymouth", region: "MI", postal: "48170", country: 'US', lat: 42.38263, lon: -83.46266, kipApproved: false, note: "Contact: Greg Deems" },
  { id: 's13', name: "Elite Fleet Automotive", street: "61550 Woodbury Ln #5", city: "Bend", region: "OR", postal: "97702", country: 'US', lat: 44.03515, lon: -121.29021, kipApproved: false, phone: "(541) 678-1836", note: "Owner Nate · Shop Manager Sevrin" },
  { id: 's14', name: "HQ Autocare", street: "12216 US-87 #3", city: "Lubbock", region: "TX", postal: "79423", country: 'US', lat: 33.48288, lon: -101.84598, kipApproved: true, phone: "(806) 730-7906", note: "Kerry Johnson" },
  { id: 's15', name: "A&M Trans and Auto", street: "G4031 S Saginaw St", city: "Burton", region: "MI", postal: "48529", country: 'US', lat: 42.97302, lon: -83.67239, kipApproved: false, phone: "(810) 743-1240" },
  { id: 's16', name: "Ramsey Towing and Service Center", street: "115 S 100 E", city: "Kanab", region: "UT", postal: "84741", country: 'US', lat: 37.04614, lon: -112.52632, kipApproved: false, phone: "(435) 644-8070" },
  { id: 's17', name: "Champion Automotive", street: "2078 Hugh Champion Rd", city: "Tryon", region: "NC", postal: "28782", country: 'US', lat: 35.25568, lon: -82.12279, kipApproved: false, phone: "(828) 894-0271" },
  { id: 's18', name: "Northeast RV", street: "702 E Market St", city: "Beavertown", region: "PA", postal: "17813", country: 'US', lat: 40.75767, lon: -77.16109, kipApproved: false, phone: "(717) 513-5457" },
  { id: 's19', name: "Atomic Auto", street: "378 Route 22", city: "Whitehouse", region: "NJ", postal: "08888", country: 'US', lat: 40.62177, lon: -74.76374, kipApproved: false, phone: "(908) 534-4495" },
  { id: 's20', name: "Steve's Shop Inc.", street: "2811 Patti Ln", city: "Louisville", region: "KY", postal: "40299", country: 'US', lat: 38.20514, lon: -85.57987, kipApproved: false, phone: "(502) 664-0527" },
  { id: 's21', name: "Liskey's", street: "119 S Larch St", city: "Lansing", region: "MI", postal: "48912", country: 'US', lat: 42.73325, lon: -84.54459, kipApproved: false, phone: "(517) 484-0100" },
  { id: 's22', name: "Crystal Lake Brake & Auto", street: "7218 Teckler Blvd", city: "Crystal Lake", region: "IL", postal: "60014", country: 'US', lat: 42.22358, lon: -88.3204, kipApproved: false, phone: "(815) 455-3587", note: "PM Specialist" },
  { id: 's23', name: "Mazvo", street: "4610 N 7th St", city: "Phoenix", region: "AZ", postal: "85014", country: 'US', lat: 33.50396, lon: -112.0651, kipApproved: false, phone: "(602) 248-8711" },
  { id: 's24', name: "The Muffler Master", street: "1119 Riverside Ave", city: "Somerset", region: "MA", postal: "02726", country: 'US', lat: 41.73069, lon: -71.15456, kipApproved: false, phone: "(774) 627-8527" },
  { id: 's25', name: "Autoproz", street: "3355 N Franklin St", city: "Christiansburg", region: "VA", postal: "24073", country: 'US', lat: 37.17578, lon: -80.41812, kipApproved: false, phone: "(540) 552-4003" },
  { id: 's26', name: "D and J Auto Repair", street: "1912 W Wackerly St", city: "Midland", region: "MI", postal: "48640", country: 'US', lat: 43.655, lon: -84.24956, kipApproved: false },
  { id: 's27', name: "CNS Transmission & Auto Repair", street: "532 W 66th St", city: "Loveland", region: "CO", postal: "80538", country: 'US', lat: 40.45954, lon: -105.08416, kipApproved: false, phone: "(303) 341-4850" },
  { id: 's28', name: "Tanner's Garage", street: "226 Steele St", city: "Jamestown", region: "NY", postal: "14701", country: 'US', lat: 42.09355, lon: -79.25225, kipApproved: false, phone: "(716) 664-7340" },
  { id: 's29', name: "Specialized Auto", street: "2114 Freedom Blvd", city: "Freedom", region: "CA", postal: "95019", country: 'US', lat: 36.93944, lon: -121.77982, kipApproved: false, phone: "(831) 724-4777" },
  { id: 's30', name: "BNB Transmission", street: "515 E Eighth St", city: "Salem", region: "VA", postal: "24153", country: 'US', lat: 37.28268, lon: -80.04824, kipApproved: false, phone: "(540) 389-7300" },
  { id: 's31', name: "Hwy 36 Auto & Diesel", street: "10440 SE Baker Rd", city: "Osborn", region: "MO", postal: "64474", country: 'US', lat: 39.75602, lon: -94.33781, kipApproved: false, phone: "(816) 675-2276" },
  { id: 's32', name: "Carmack's Garage", street: "29166 Old Tarby Rd", city: "Poteau", region: "OK", postal: "74953", country: 'US', lat: 35.09947, lon: -94.62893, kipApproved: false, phone: "(918) 647-0684" },
  { id: 's33', name: "Quality Fuel Auto & Truck Repair", street: "550 Crescent Blvd", city: "West Collingswood", region: "NJ", postal: "08107", country: 'US', lat: 39.91534, lon: -75.08997, kipApproved: false, phone: "(856) 477-2271" },
  { id: 's34', name: "Alex Auto Repair", street: "816 NW 7th Terrace", city: "Fort Lauderdale", region: "FL", postal: "33311", country: 'US', lat: 26.13338, lon: -80.15174, kipApproved: false, phone: "(954) 864-8304" },
  { id: 's35', name: "County Truck & Auto", street: "140 E Merrick Rd", city: "Valley Stream", region: "NY", postal: "11580", country: 'US', lat: 40.66316, lon: -73.69241, kipApproved: false, phone: "(516) 561-0661" },
  { id: 's36', name: "Action Tire and Auto", street: "40 Morrow Rd", city: "Barrie", region: "ON", postal: "L4N 3V8", country: 'CA', lat: 44.36023, lon: -79.70099, kipApproved: false, phone: "(705) 726-7868" },
  { id: 's37', name: "Certified Automotive Solutions", street: "77 Walnut St", city: "Peabody", region: "MA", postal: "01960", country: 'US', lat: 42.52575, lon: -70.92015, kipApproved: false, phone: "(978) 587-3765" },
  { id: 's38', name: "Pete's Garage", street: "33 Wadsworth St", city: "Danvers", region: "MA", postal: "01923", country: 'US', lat: 42.56311, lon: -70.94768, kipApproved: false, phone: "(978) 774-0738" },
  { id: 's39', name: "Last Chance Garage", street: "4 Miller Rd", city: "Mahopac", region: "NY", postal: "10541", country: 'US', lat: 41.34555, lon: -73.75286, kipApproved: false, phone: "(845) 621-7155" },
  { id: 's40', name: "Gretchen's Automotive", street: "1965 Palo Verde Ave", city: "Long Beach", region: "CA", postal: "90815", country: 'US', lat: 33.79186, lon: -118.10801, kipApproved: false, phone: "(562) 430-3728" },
  { id: 's41', name: "Stellar Auto & Mobility", street: "7791 Industrial Rd", city: "West Melbourne", region: "FL", postal: "32904", country: 'US', lat: 28.09818, lon: -80.67777, kipApproved: false, phone: "(321) 477-1234" },
  { id: 's42', name: "Judd's Auto Repair", street: "6109 US Route 5", city: "Westminster", region: "VT", postal: "05158", country: 'US', lat: 43.09687, lon: -72.44376, kipApproved: false, phone: "(802) 722-4200" },
  { id: 's43', name: "Sergio's Auto Repair", street: "72934 Haskell Rd", city: "Thousand Palms", region: "CA", postal: "92276", country: 'US', lat: 33.81563, lon: -116.38918, kipApproved: false, phone: "(760) 343-3041" },
  { id: 's44', name: "Oxmoor Collision Repair Center", street: "11505 Electron Dr", city: "Louisville", region: "KY", postal: "40299", country: 'US', lat: 38.20301, lon: -85.546, kipApproved: false, phone: "(502) 423-3980" },
  { id: 's45', name: "AAMCO Transmission and Total Car Care", street: "705 E Hibiscus Blvd", city: "Melbourne", region: "FL", postal: "32901", country: 'US', lat: 28.08506, lon: -80.6099, kipApproved: false, phone: "(321) 723-4801" },
  { id: 's46', name: "Central Body", street: "1401 S 16th St", city: "Council Bluffs", region: "IA", postal: "51501", country: 'US', lat: 41.24861, lon: -95.86755, kipApproved: false, phone: "(712) 396-2714" },
  { id: 's47', name: "Triton Car Care", street: "6635 S Tenaya Way, Unit 210", city: "Las Vegas", region: "NV", postal: "89113", country: 'US', lat: 36.06788, lon: -115.25173, kipApproved: false, phone: "(702) 780-8770" },
  { id: 's48', name: "Custom Innovation", street: "4546 Peralta Ave", city: "Fremont", region: "CA", postal: "94536", country: 'US', lat: 37.55108, lon: -122.01138, kipApproved: false, phone: "(510) 338-8955" },
  { id: 's49', name: "United Auto Repair", street: "400 El Dorado St", city: "Stockton", region: "CA", postal: "95202", country: 'US', lat: 37.95682, lon: -121.29086, kipApproved: false, phone: "(209) 941-8218" },
  { id: 's50', name: "K&S Automotive", street: "37444 Sycamore St Unit 2", city: "Newark", region: "CA", postal: "94560", country: 'US', lat: 37.52708, lon: -122.03236, kipApproved: false, phone: "(510) 494-9545" },
  { id: 's51', name: "Dee Jays Auto Center and Car Wash", street: "1472 Fall River Ave", city: "Seekonk", region: "MA", postal: "02771", country: 'US', lat: 41.78714, lon: -71.31728, kipApproved: false, phone: "(508) 336-5953" },
  { id: 's52', name: "Gaskells Towing", street: "537 G.A.R. Highway", city: "Swansea", region: "MA", postal: "02777", country: 'US', lat: 41.74763, lon: -71.20471, kipApproved: false, phone: "(508) 379-1002" },
  { id: 's53', name: "Showcase Auto and Truck", street: "2113 G.A.R. Highway", city: "Swansea", region: "MA", postal: "02777", country: 'US', lat: 41.76447, lon: -71.2573, kipApproved: false, phone: "(508) 379-0003" },
  { id: 's54', name: "Wayside Auto Sales", street: "1651 Fall River Ave", city: "Seekonk", region: "MA", postal: "02771", country: 'US', lat: 41.78441, lon: -71.30937, kipApproved: false, phone: "(508) 336-7143", note: "Specializes in EV" },
  { id: 's55', name: "Allen's Auto and RV", street: "8035 S 21 Rd", city: "Cadillac", region: "MI", postal: "49601", country: 'US', lat: 44.2217, lon: -85.61854, kipApproved: false, phone: "(231) 253-3455" },
  { id: 's56', name: "Thomas Auto Repair", street: "2544 W Broadway Rd", city: "Phoenix", region: "AZ", postal: "85041", country: 'US', lat: 33.40679, lon: -112.11309, kipApproved: false },
];
