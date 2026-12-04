/**
 * Video Library: the ProMasters Only YouTube how-to videos, by category.
 * Categories show in this order; a category with no videos is hidden.
 * `id` is the YouTube video ID (the part after youtu.be/). Titles are short
 * names in the old app's style; the full YouTube titles are in the comments.
 */

export interface Video {
  id: string;
  title: string;
}

export interface VideoCategory {
  name: string;
  videos: Video[];
}

export const VIDEO_CATEGORIES: VideoCategory[] = [
  {
    name: 'Body',
    videos: [
      // Everything to Know About Sealing The Cowl
      { id: '2M6zug0P8q0', title: 'Cowl Sealing' },
      // Instrument Cluster Speedometer Odometer Replace
      { id: 'w0LzRut8Odg', title: 'Instrument Cluster Replacement' },
      // How to Remove and Install the Radio. Uconnect 5
      { id: 't0WFRYJFWxM', title: 'Radio Removal and Replacement' },
      // How to Remove the Grille on a Promaster
      { id: 'NloyxLgSvrI', title: 'Grille Removal' },
    ],
  },
  {
    name: 'Brakes',
    videos: [
      // Beginners Brake Job - Chock full of info on Promaster Brakes
      { id: 'Isxz7hhRLwg', title: 'Beginners Brake Job' },
    ],
  },
  {
    name: 'Cooling',
    videos: [
      // Ram Promaster Coolant Leak Issues
      { id: 'bQj3UDwuLW8', title: 'Coolant Leak Issues' },
      // Fan Fans Module Replacement HOW TO
      { id: '6SQL7zpF6fQ', title: 'Radiator Fan Module Replacement' },
      // leaking coolant, leaking oil, how to FIND the easy, cheap, non-stupid way
      { id: 'oXp1qL3x-Yw', title: 'Finding Coolant and Oil Leaks' },
    ],
  },
  {
    name: 'Engine',
    videos: [
      // The Pentastar Tick. What Causes It, What Fixes It, Cost
      { id: 'l22Nzf3_8j0', title: 'The Pentastar Tick' },
      // JUST THE TIP: Metal Glitter in Oil Filter. Confirming the Pentastar Tick
      { id: 'oxASS5XQ7ZI', title: 'Confirming the Pentastar Tick' },
      // Alternator Replacement Start to Finish. Includes UPGRADE!
      { id: 'KcLaBxzz6ZM', title: 'Alternator Replacement' },
      // Battery and Charging Behaviors. Basic diagnosis if it's not charging
      { id: 'idzwBx8bUKk', title: 'Battery and Charging Diagnosis' },
      // Serpentine Belt Replacement
      { id: 'BhuWT0DHJo0', title: 'Serpentine Belt Replacement' },
      // How to FORCE CRANK the Ram Promaster to diagnose a bad starter or ignition switch
      { id: 'Pu_Qqiijkck', title: 'Force Crank to Test the Starter' },
    ],
  },
  { name: 'General Maintenance and Common Problems', videos: [] },
  { name: 'HVAC', videos: [] },
  { name: 'Suspension and Steering', videos: [] },
  { name: 'Transmission', videos: [] },
  { name: 'Wheels and Tires', videos: [] },
];
