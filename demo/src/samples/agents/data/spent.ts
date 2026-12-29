// What every agent spent from the 1st to the 19th of November, in cents. The runs of the month are cut to
// these amounts (data/month.ts), and every view adds up the runs, never this table.
export const spent: Record<string, readonly number[]> = {
  site: [0, 164, 782, 175, 641, 439, 0, 0, 297, 656, 428, 3869, 267, 0, 0, 177, 829, 487, 605],
  invoices: [0, 294, 312, 315, 365, 335, 0, 0, 356, 332, 292, 344, 308, 0, 0, 300, 338, 318, 241],
  night: [246, 310, 209, 216, 285, 211, 314, 223, 309, 217, 284, 279, 294, 243, 298, 270, 210, 264, 38],
  freight: [44, 156, 99, 158, 162, 116, 105, 57, 111, 158, 114, 146, 119, 155, 54, 141, 97, 132, 75],
  refunds: [43, 24, 45, 45, 21, 20, 36, 25, 24, 63, 49, 41, 23, 49, 36, 28, 66, 22, 28],
  handbook: [26, 88, 95, 49, 115, 113, 19, 24, 116, 50, 110, 80, 115, 16, 25, 85, 113, 105, 2],
  timetable: [0, 223, 0, 218, 0, 0, 0, 0, 220, 0, 183, 0, 0, 0, 0, 112, 0, 187, 0],
  reviews: [0, 0, 0, 0, 0, 92, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
}
