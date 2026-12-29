// Rules and calculations shown on the About page, one collapsible item each.
export const METHODS = [
  {
    title: "Limits",
    body: [
      "EIA publishes electricity and gas prices two to three months late, so the latest months are missing.",
      "Rate cases cover only California, Colorado, New York and Oregon. EIA surveys heating fuels from October to March. Connecticut, Maine, Massachusetts and New York run their own surveys, some of them less often in summer.",
      "Rate cases and surveys are read from web pages and can contain extraction errors. Check the linked source before relying on one.",
    ],
  },
  {
    title: "Electricity prices and bills",
    body: [
      "The 12-month price is total revenue over total kWh sold, so high-use months count more. Monthly prices mostly show the weather.",
      "The average bill is revenue over customers, EIA's own method. When EIA withholds a month's sales, we compute them from revenue and price.",
    ],
  },
  {
    title: "Change since 2019",
    body: "Compares the latest 12-month price with the 2019 average. Inflation is the change in the CPI-U all-items index over the same periods.",
  },
  {
    title: "Utilities",
    body: "Utility figures come from EIA-861M and cover utilities with 10,000 or more homes. In retail-choice states such as Texas, Massachusetts and Ohio, they cover only a fraction of homes. When EIA leaves a utility's month blank, its 12-month figures and the years they are compared with leave that month out, and the page names it.",
  },
  {
    title: "European prices",
    body: [
      "Household electricity and gas prices come from Eurostat, twice a year, for a typical home with all taxes included. Pump prices are the EU's weekly averages with taxes. Prices are in euros and not adjusted for inflation.",
      "Wholesale prices are averages of the hourly day-ahead price. The hours and months follow Central European Time. Italy, Norway, Sweden and Denmark have several price zones, shown as one national average.",
      "Ranks and maps leave out a country whose latest figure is older than the EU average's. The UK and Switzerland do not report to Eurostat, so only their wholesale price and electricity mix are shown.",
    ],
  },
  {
    title: "Rate cases",
    body: "Requested is the increase a utility filed for. Approved is the first year's increase, where the regulator states it. A figure is shown only where the commission's page prints it.",
  },
];
