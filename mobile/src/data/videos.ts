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
  {
    name: 'General Maintenance and Common Problems',
    videos: [
      // Pentastar Oil Cap O Ring placement
      { id: 'v3DehL0Yk8E', title: 'Oil Cap O-Ring Placement' },
      // A Fistful of Fluid! Fluids specs, amounts
      { id: 'SJmZeNL0uag', title: 'Fluid Specs and Capacities' },
      // Tow/Haul mode EXPLAINED. Downshifting on hills
      { id: 'SGgRz4b1YQY', title: 'Tow/Haul Mode Explained' },
      // ESC / Hill Holder common problem causes, solutions
      { id: 'yw6EtotwPqY', title: 'ESC and Hill Holder Problems' },
      // Catalytic Converter Theft - Why you can stop worrying
      { id: 'GK4FlN2qYjM', title: 'Catalytic Converter Theft' },
      // Your Van Has a Hidden Step!
      { id: 'xilsqducg40', title: 'The Hidden Step' },
      // The $40 Oil Change is BACK! Pump Extractor
      { id: 'NRpcuTZlLYg', title: 'Easy Oil Change with an Extractor' },
      // Get the right oil filter wrench ratchet socket
      { id: 'InAcobu2LX8', title: 'Choosing an Oil Filter Wrench' },
      // How to Aim Your Headlights
      { id: '_gL-3euZRnY', title: 'Headlight Aiming' },
    ],
  },
  {
    name: 'HVAC',
    videos: [
      // Have Heat Again! Blend Temperature Door HVAC Actuator Motor
      { id: 'g08tAMY77ac', title: 'Blend Door Actuator Replacement' },
      // Blower Fan Replacement VITAL KNOWLEDGE
      { id: 'mVQwpohI8So', title: 'Blower Fan Replacement' },
      // HVAC mode door heater a/c actuator motor repair
      { id: 'n5inFDjA6uQ', title: 'Mode Door Actuator Repair' },
      // Replace a rusty Heater Return Hose and Thermostat pipe
      { id: 'OavlYPcPSfY', title: 'Heater Return Hose Replacement' },
    ],
  },
  {
    name: 'Suspension and Steering',
    videos: [
      // Bad Strut Diagnosis Sound of Worn Struts
      { id: 'x5WzHKtSOd8', title: 'Diagnosing Worn Struts' },
      // STRUT Replacement Start to Finish
      { id: 'm3yu6bSL_Yw', title: 'Strut Replacement' },
      // Rear Shocks - Everything You Need to Know
      { id: '3PyWoJz8mPg', title: 'Rear Shocks' },
      // Customer robbed by Dealer on Wheel Bearings! Replace yours cheaper
      { id: 'c8jicLeh1P4', title: 'Wheel Bearing Replacement' },
      // 2014-2025 BALL JOINT Replacement Start to Finish
      { id: 'mIOqNdLJC5I', title: 'Ball Joint Replacement' },
      // JUST THE TIP: Power Steering Fluid Cooler Leak EASY Fix
      { id: 'GHqfPT2EbPY', title: 'Power Steering Cooler Leak Fix' },
    ],
  },
  {
    name: 'Transmission',
    videos: [
      // New Series - Transmission - Everything you need to know - Part 1
      { id: 'oEKs8Nzh1W8', title: 'Transmission Overview (Part 1)' },
      // Short topics: flexplate inspection, trans fluid tool
      { id: 'd3DaiU_TR5E', title: 'Flexplate Inspection and Trans Fluid Tool' },
      // Transmission Removal Replacement Flexplate Torque Converter PART I
      { id: 'cTHHXUEjFhY', title: 'Transmission Removal and Replacement' },
      // Axle Diagnosis #shorts
      { id: '6BuPmC9AfMA', title: 'Axle Diagnosis' },
      // How to install a passenger side axle by Yourself
      { id: 'CKGnAlu4r3o', title: 'Passenger Side Axle Install' },
    ],
  },
  {
    name: 'Wheels and Tires',
    videos: [
      // BETTER Lug Wrench Tire Change Nuts Torque
      { id: 'N7XEvLTLXA8', title: 'Lug Wrench and Lug Nut Torque' },
      // Just the Tip: Anti Seize Your Lug Nuts
      { id: 'PO9E_ws4CqE', title: 'Anti-Seize Your Lug Nuts' },
      // JUST THE TIP: Installing the Hub Cap, Wheel Cover
      { id: 'LRdnAvWshMw', title: 'Installing the Hub Cap' },
    ],
  },
];
