import { describe, expect, it } from 'vitest'
import { judgeV4, judgeV5, limitDays } from './judgeV4'
import { addDays } from './math'
import { changeLabel, sinceBest, standing } from './trend'

/** "80x8,8,7" on a day number. Weight 0 is bodyweight. */
const at = (day, text) => {
  const [kg, reps] = text.split('x')
  return { date: addDays('2026-01-05', day), sets: reps.split(',').map((r) => ({ weightKg: Number(kg), reps: Number(r) })) }
}
/** The same gap between sessions all the way. */
const every = (gap, ...texts) => texts.map((t, i) => at(i * gap, t))
const LETTER = { UP: 'g', SAME: '-', HOLD: 'y', DOWN: 'r', NEW: 'n' }
const coloursV4 = (sessions) => judgeV4(sessions).map((v) => LETTER[v.direction]).join('')
const colours = (sessions) => judgeV5(sessions).map((v) => LETTER[v.direction]).join('')
const repeat = (n, text) => Array.from({ length: n }, () => text)

describe('green: a new best', () => {
  it('more reps, more weight for 6 or more, or a record estimated max', () => {
    expect(colours(every(4, '80x8', '80x9', '82.5x6', '90x4', '95x2'))).toBe('ngg--')
    expect(colours(every(4, '80x8', '90x5', '95x5'))).toBe('ngg')
  })
  it('beating last time is not enough when an earlier session was better', () => {
    expect(colours(every(4, '80x10', '80x8', '80x9', '80x10', '80x11'))).toBe('n---g')
  })
  it('V5: going lighter for more reps is no best, unless the set really is stronger', () => {
    expect(coloursV4(every(11, '55x10', '50x12'))).toBe('ng')
    expect(colours(every(11, '55x10', '50x12'))).toBe('n-')
    expect(colours(every(4, '82.5x5', '80x6'))).toBe('n-')
    expect(colours(every(4, '82.5x5', '80x8'))).toBe('ng')
  })
  it('V5: more reps than last time at that weight still counts on a lighter day', () => {
    expect(colours(every(4, '100x5', '80x10', '100x5', '80x11'))).toBe('n--g')
    expect(colours(every(4, '55x10', '50x12', '50x13'))).toBe('n-g')
  })
  it('more reps on the later sets counts, an extra set does not', () => {
    expect(colours(every(4, '80x8,7,6', '80x8,8,7'))).toBe('ng')
    expect(colours(every(4, '80x8,7,6', '80x8,7,6,6'))).toBe('n-')
    expect(colours(every(4, '80x8,7,6', '80x8,8'))).toBe('ng')
    expect(colours(every(4, '80x8,7,6', '80x9,5,5'))).toBe('ng')
  })
  it('bodyweight: more reps, or the first plate added', () => {
    expect(colours(every(4, '0x10', '0x11', '5x6', '0x12'))).toBe('nggg')
  })
})

describe('no colour: normal days', () => {
  it('one worse session, or a slightly worse one, says nothing', () => {
    expect(colours(every(4, '80x10', '80x10', '80x10', '80x7', '80x10', '80x9', '80x9'))).toBe('n------')
  })
  it('moving up after 12s and working at a new weight is never red', () => {
    expect(colours(every(4, '50x12,12,12', '50x12,12,12', '52.5x6,6,6', '52.5x6,6,6', '52.5x6,6,6', '52.5x7,6,6'))).toBe('n-g--g')
  })
  it('two sessions 10% or more lighter are a lighter week, not a slip', () => {
    expect(colours(every(3, '100x8', '100x8', '100x8', '90x8', '85x8', '100x8'))).toBe('n-----')
    expect(colours(every(3, '100x8', '100x8', '100x8', '85x8', '85x8', '100x8'))).toBe('n-----')
  })
})

describe('red: down two sessions in a row', () => {
  it('needs both, against the middle of the three before', () => {
    expect(colours(every(4, '80x10', '80x10', '80x9', '80x7', '80x7'))).toBe('n---r')
    expect(colours(every(4, '80x10', '80x10', '80x9', '80x7', '80x9'))).toBe('n----')
    expect(colours(every(4, '0x15', '0x14', '0x15', '0x11', '0x12'))).toBe('n---r')
  })
  it('stays quiet until there are three sessions to compare with', () => {
    expect(colours(every(4, '80x10', '80x7', '80x7'))).toBe('n--')
  })
})

describe('yellow: no best for twice as long as usual', () => {
  // A beginner who sets a best every session, then stops.
  const beginner = ['60x6', '60x7', '60x8', '60x9', '60x10']
  it('once a week it comes at 3 sessions, twice a week at 6: 3 weeks either way', () => {
    expect(colours(every(7, ...beginner, ...repeat(4, '60x10')))).toBe('ngggg--yy')
    expect(colours(every(3.5, ...beginner, ...repeat(7, '60x10')).map((s, i) => ({ ...s, date: addDays('2026-01-05', Math.floor(i * 3.5)) })))).toBe('ngggg-----yy')
  })
  it('waits longer for a lift that moves slowly', () => {
    // A best every 3 weeks: yellow after 6 weeks, not 3.
    const slow = ['100x6', '100x6', '100x6', '100x7', '100x7', '100x7', '100x8', '100x8', '100x8', '100x9']
    expect(colours(every(7, ...slow, ...repeat(7, '100x9')))).toBe('n--g--g--g-----yy')
  })
  it('keeps the limit between 3 and 12 weeks, and uses 6 weeks until the pace is known', () => {
    expect(limitDays([])).toBe(42)
    expect(limitDays([3, 3])).toBe(42)
    expect(limitDays([3, 3, 4])).toBe(21)
    expect(limitDays([14, 21, 28])).toBe(42)
    expect(limitDays([70, 70, 70])).toBe(84)
    expect(limitDays([90, 90, 7, 7, 7, 7, 7])).toBe(21)
  })
  it('never before 3 sessions, however long they are apart', () => {
    expect(colours([0, 5, 10, 15, 41, 67].map((d, i) => at(d, ['60x6', '60x7', '60x8', '60x9', '60x9', '60x9'][i])))).toBe('nggg--')
  })
  it('a break of over 4 weeks starts the count again', () => {
    const days = [0, 7, 14, 21, 28, 63, 70, 77, 84]
    const texts = [...beginner, '60x8', '60x8', '60x9', '60x9']
    const out = judgeV4(days.map((d, i) => at(d, texts[i])))
    expect(out.map((v) => v.direction)).toEqual(['NEW', 'UP', 'UP', 'UP', 'UP', 'SAME', 'SAME', 'SAME', 'HOLD'])
    expect(out.map((v) => v.sessionsSinceBest)).toEqual([null, 0, 0, 0, 0, null, null, null, 4])
  })
  it('a lift brought back every 5 weeks never nags', () => {
    expect(colours(every(35, '60x8', '60x8', '60x8', '60x8', '60x8', '60x8'))).toBe('n-----')
  })
  it('a best is the best of the last 6 months', () => {
    const cut = [at(0, '100x10'), at(7, '100x10')]
    for (let d = 14; d <= 180; d += 7) cut.push(at(d, '90x8'))
    expect(judgeV4([...cut, at(196, '90x9')]).at(-1).direction).toBe('UP')
    expect(judgeV4([...cut.slice(0, 20), at(140, '90x9')]).at(-1).direction).not.toBe('UP')
  })
})

describe('the words', () => {
  it('names the count from 3 sessions and never says stalled', () => {
    expect(standing({ deltaDirection: 'SAME', sessionsSinceBest: 2 })).toBe('')
    expect(standing({ deltaDirection: 'SAME', sessionsSinceBest: 3 })).toBe('3 sessions since your best')
    expect(standing({ deltaDirection: 'HOLD', sessionsSinceBest: 9 })).toBe('9 sessions since your best')
    expect(standing({ deltaDirection: 'UP', sessionsSinceBest: 0 })).toBe('New best')
    expect(standing(undefined)).toBe('')
    expect(sinceBest({ sessionsSinceBest: null })).toBe('')
  })
  it('never lets the change argue with the colour', () => {
    const p = (bestWeightKg, bestReps, deltaDirection, deltaPct) => ({ bestWeightKg, bestReps, deltaDirection, deltaPct })
    expect(changeLabel(p(80, 8, 'UP', 0), p(80, 8))).toBe('New best')
    expect(changeLabel(p(82.5, 6, 'UP', -7), p(80, 12))).toBe('New best')
    expect(changeLabel(p(80, 9, 'UP', 2.6), p(80, 8))).toBe('+1 rep')
    expect(changeLabel(p(80, 7, 'DOWN', 2), p(80, 6))).toBe('Still down')
    expect(changeLabel(p(80, 7, 'SAME', -2), p(80, 8))).toBe('−1 rep')
  })
})
