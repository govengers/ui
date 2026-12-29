// The descriptions, in Markdown. An issue that is not here has none: its page offers to write one.
export const descriptions: Record<string, string> = {
  'FW-214': `After a dip of the supply below 2.6 V the radio loses its parent. The controller heats on, but the app shows it as offline until somebody cuts the power.

### Steps
1. Supply at 3.0 V, controller joined to the mesh
2. Dip to 2.4 V for 200 ms
3. Wait 60 seconds

### Measured
| Board | Dips | Rejoined | Slowest | Sleep |
|-------|-----:|---------:|--------:|------:|
| rev B | 40 | 40 | 4 s | 14 µA |
| rev C | 40 | 0 | none | 14 µA |
| rev C, new match | 40 | 40 | 5 s | 17 µA |

### Done when
- [x] Seen on the bench
- [x] Cause named
- [ ] 100 dips on three boards without a loss
- [ ] Sleep current stays at 14 µA`,
  'FW-209': `A controller without a clock has no schedule: it falls back to 17 °C until it hears the time again. In a power cut at night that is a cold morning.

### Wanted
Repeat the last full day the controller knows. Correct it on the first contact with the mesh.

### Done when
- [x] Power off for 26 hours, schedule back within 60 seconds of the first contact
- [x] The display shows that the time is estimated`,
  'HW-88': `Rev C is 2.1 dB down at the band edge because the ground plane moved closer to the feed.

### Plan
1. New values for the two inductors
2. Rework two boards by hand
3. Measure across the band, then change the drawing

### Done when
- [x] Return loss better than 12 dB across the band
- [ ] Drawing and parts list changed`,
  'APP-131': `The installer types a 16-digit code today. In a dark plant room that takes about a minute and goes wrong every fifth time.

### Wanted
Point the camera at the label, hear a tone, next controller. The typed code stays as the way without a camera.`,
  'FW-212': `When a window opens, the room cools faster than any wall lets it. Today the controller answers with full heat.

### Wanted
Close the valve for 30 minutes when the temperature falls by more than 1.5 °C within 5 minutes. A press on the knob ends it.

### Done when
- [x] The slope comes from the last five readings
- [ ] No false alarm in the recordings from the test home`,
  'FW-217': `A room without a schedule is not heated at all. In an empty home that is a burst pipe in January.

### Done when
- [ ] Below 5 °C the valve opens, whatever the schedule says
- [ ] Above 7 °C it closes again
- [ ] The app shows why the room is heated`,
  'FW-218': `A controller that changes hands still belongs to the home it was paired with. Only the app of the old owner can release it.

### Done when
- [ ] Both keys held for 8 seconds, the display counts down
- [ ] Network keys and schedule are gone, the valve calibration stays
- [ ] Letting go earlier changes nothing`,
  'FW-221': `The test lab measures with one table of transmit power, channels and duty cycle. After this issue it does not change any more.

### Done when
- [ ] FW-214 is closed
- [ ] Ruth has the table as a signed file
- [ ] A change in the table fails the build`,
}
