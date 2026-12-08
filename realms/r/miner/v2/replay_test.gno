package miner

// Replay tests: one property or boundary of Collect per test. Each compares
// the realm with the same actions replayed directly on the economy package
// (the client runs that code too), so a test fails on any difference, not
// only on the field it is about.

import (
	"strconv"
	"strings"
	"testing"

	"gno.land/p/nt/uassert/v0"

	eco "gno.land/p/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2"
)

// fund sets the wallet and value of the player's stored farm (test setup: a
// fresh farm can afford little and has no model unlocked beyond the first)
// and returns a copy to replay on directly.
func fund(a address, wallet, value float64) *eco.State {
	p := get(a)
	st := farmOf(p)
	st.Wallet = wallet
	st.Value = value
	save(p, st, false)
	return farmOf(p)
}

// joinAt joins a at time j.
func joinAt(cur realm, a address, j int64) {
	at(j)
	testing.SetRealm(testing.NewUserRealm(a))
	Join(cross(cur))
}

// collectAt collects the log for a at block time tc.
func collectAt(cur realm, a address, tc int64, lines ...string) string {
	at(tc)
	testing.SetRealm(testing.NewUserRealm(a))
	return Collect(cross(cur), strings.Join(lines, "\n"))
}

// head is the start of a Collect result.
func head(applied int, skipped ...string) string {
	return `{"applied":` + strconv.Itoa(applied) + `,"skipped":[` + strings.Join(skipped, ",") + `],`
}

func sk(i int, msg string) string { return `{"i":` + strconv.Itoa(i) + `,"err":"` + msg + `"}` }

// A line dated exactly at the last Collect is skipped; one ms later it is
// replayed.
func TestSkipAtExactlyLastCollect(cur realm, t *testing.T) {
	open()
	j := S + D
	joinAt(cur, alice, j)
	d := fund(alice, 5000, 0)
	t1 := j + 6*H
	collectAt(cur, alice, t1)
	d.Claim(t1)
	t2 := t1 + 6*H
	out := collectAt(cur, alice, t2, line(t1, "b|1,0"), line(t1+1, "b|1,0"))
	uassert.True(t, strings.HasPrefix(out, head(1, sk(0, ErrBeforeCollect))), out)
	_, err := d.BuyCard(1, t1+1, false)
	uassert.NoError(t, err)
	d.Claim(t2)
	uassert.Equal(t, d.JSON(), State(alice))
	uassert.Equal(t, 2, len(farm(alice).Cards))
}

// A log whose every line is skipped or refused leaves the same farm,
// projection and record as an empty Collect at the same block time.
func TestOnlySkippedLinesEqualEmptyCollect(cur realm, t *testing.T) {
	open()
	j := S + 2*D
	joinAt(cur, alice, j)
	joinAt(cur, bob, j)
	t1 := j + 4*D // more than MaxBackdate after the Join
	outA := collectAt(cur, alice, t1,
		line(j, "r|"),                // at the Join
		line(j+H, "s|1"),             // too old
		line(t1-H, "s|99"),           // refused: no such card
		line(t1-2*H, "s|1"),          // out of order
		line(t1-H+1, "b|16,1"),       // refused: not released
		line(t1-H+2, "C|"),           // refused: nothing to overclock
		line(t1+MaxAhead, "w|9,1,0")) // refused: no such rig
	outB := collectAt(cur, bob, t1)
	uassert.True(t, strings.HasPrefix(outA, head(0, sk(0, ErrBeforeCollect), sk(1, ErrTooOld), sk(2, "No such card"),
		sk(3, ErrOutOfOrder), sk(4, "Not released yet"), sk(5, eco.ErrNoOCGain.Error()), sk(6, "No such rig"))), outA)
	uassert.True(t, strings.HasPrefix(outB, head(0)), outB)
	uassert.Equal(t, outB[len(head(0)):], outA[strings.Index(outA, `],"season"`)+2:])
	uassert.Equal(t, State(bob), State(alice))
	pa, pb := get(alice), get(bob)
	uassert.Equal(t, pb.farm, pa.farm)
	uassert.Equal(t, pb.proj, pa.proj)
	uassert.Equal(t, t1, pa.lastCollect)
	uassert.Equal(t, 1, pa.collects)
	uassert.Equal(t, t1, farm(alice).LastClaim) // collected at block time
}

// The skip rules apply in order: before the last Collect, then too old,
// then out of order. A line that is both too old and earlier than the line
// before it is reported "Too old".
func TestSkipReasonPrecedence(cur realm, t *testing.T) {
	open()
	j := S + D
	joinAt(cur, alice, j)
	now := j + 5*D
	old := now - MaxBackdate
	out := collectAt(cur, alice, now,
		line(j-1, "s|99"),   // before the Join and too old
		line(j+2*H, "s|99"), // too old
		line(j+H, "s|99"),   // too old and out of order
		line(old, "s|99"),   // the oldest line replayed
		line(old-1, "s|99"), // too old, though earlier than the line before
		line(now-H, "s|99"),
		line(now-2*H, "s|99")) // out of order
	uassert.True(t, strings.HasPrefix(out, head(0, sk(0, ErrBeforeCollect), sk(1, ErrTooOld), sk(2, ErrTooOld),
		sk(3, "No such card"), sk(4, ErrTooOld), sk(5, "No such card"), sk(6, ErrOutOfOrder))), out)
}

// A line the economy refuses still counts for the order of the log: an
// earlier-dated line after it is out of order, even one that would apply.
func TestRefusedLineStillOrdersLog(cur realm, t *testing.T) {
	open()
	j := S + D
	joinAt(cur, alice, j)
	now := j + 10*H
	out := collectAt(cur, alice, now, line(now-2*H, "s|99"), line(now-3*H, "s|1"), line(now-H, "s|1"))
	uassert.True(t, strings.HasPrefix(out, head(1, sk(0, "No such card"), sk(1, ErrOutOfOrder))), out)
	d := joined(j)
	d.SellCard(99, now-2*H) // refused, but it settles the farm like on chain
	_, err := d.SellCard(1, now-H)
	uassert.NoError(t, err)
	d.Claim(now)
	uassert.Equal(t, d.JSON(), State(alice))
}

// Skipped lines are reported with their 0-based index in the log, in log
// order, and applied + skipped is the number of lines.
func TestSkippedIndicesZeroBased(cur realm, t *testing.T) {
	open()
	j := S + D
	joinAt(cur, alice, j)
	t1 := j + 2*H
	collectAt(cur, alice, t1)
	now := t1 + 8*H
	lines := []string{
		line(t1+H, "s|99"),      // 0 refused
		line(t1, "r|"),          // 1 before the last Collect
		line(t1+2*H, "s|1"),     // 2 applied
		line(t1+90*60000, "u|"), // 3 out of order
		line(t1+3*H, "s|1"),     // 4 refused: sold at line 2
		line(now+1000, "c|1"),   // 5 refused, at block time
	}
	out := collectAt(cur, alice, now, lines...)
	uassert.True(t, strings.HasPrefix(out, head(1, sk(0, "No such card"), sk(1, ErrBeforeCollect), sk(3, ErrOutOfOrder),
		sk(4, "No such card"), sk(5, "No such card"))), out)
	uassert.Equal(t, len(lines), 1+strings.Count(out, `{"i":`))
}

// Two lines up to MaxAhead past block time are both replayed, at block
// time, in log order.
func TestClampedLinesShareBlockTime(cur realm, t *testing.T) {
	open()
	j := S + D
	joinAt(cur, alice, j)
	d := fund(alice, 5000, 1000)
	now := j + 12*H
	out := collectAt(cur, alice, now, line(now+1, "s|1"), line(now+MaxAhead, "b|1,0"), line(now+MaxAhead, "b|2,0"))
	uassert.True(t, strings.HasPrefix(out, head(3)), out)
	for _, f := range []func() error{
		func() error { _, e := d.SellCard(1, now); return e },
		func() error { _, e := d.BuyCard(1, now, false); return e },
		func() error { _, e := d.BuyCard(2, now, false); return e },
	} {
		uassert.NoError(t, f())
	}
	d.Claim(now)
	uassert.Equal(t, d.JSON(), State(alice))
	uassert.Equal(t, now, farm(alice).Last) // nothing is replayed after block time
}

// A line clamped to block time moves the order mark to block time: a later
// line dated before block time is out of order, even though its own
// timestamp is earlier than the clamped line's.
func TestClampedLineBlocksEarlierLines(cur realm, t *testing.T) {
	open()
	j := S + D
	joinAt(cur, alice, j)
	now := j + 12*H
	out := collectAt(cur, alice, now, line(now+500, "s|99"), line(now-1, "s|1"), line(now, "s|1"))
	uassert.True(t, strings.HasPrefix(out, head(1, sk(0, "No such card"), sk(1, ErrOutOfOrder))), out)
	uassert.Equal(t, 0, len(farm(alice).Cards))
}

// Lines with the same timestamp are all replayed, in log order.
func TestEqualTimestampsApply(cur realm, t *testing.T) {
	open()
	j := S + D
	joinAt(cur, alice, j)
	d := fund(alice, 5000, 1000) // model 2 unlocks at 300
	now := j + 12*H
	ts := now - 3*H
	lines := []string{line(ts, "b|1,0"), line(ts, "b|1,0"), line(ts, "c|2"), line(ts, "s|1"), line(ts, "b|2,0")}
	out := collectAt(cur, alice, now, lines...)
	uassert.True(t, strings.HasPrefix(out, head(5)), out)
	d.BuyCard(1, ts, false)
	d.BuyCard(1, ts, false)
	d.Overclock(2, ts)
	d.SellCard(1, ts)
	d.BuyCard(2, ts, false)
	d.Claim(now)
	uassert.Equal(t, d.JSON(), State(alice))
	st := farm(alice)
	uassert.Equal(t, 1, st.Cards[2].OC)
	uassert.Equal(t, 2, st.Cards[4].T)
}

// A malformed last line aborts the whole Collect: the farm, projection,
// last Collect time, Collect count and season ladder stay as they were,
// and the same log without that line then replays in full.
func TestAbortLeavesRecordUntouched(cur realm, t *testing.T) {
	open()
	j := S + D
	joinAt(cur, alice, j)
	fund(alice, 5000, 1000)
	t1 := j + H
	collectAt(cur, alice, t1)
	p := get(alice)
	before := *p
	res := SeasonResult(1)
	ps := PlayerSeason(alice)
	now := t1 + 10*H
	good := []string{line(now-3*H, "b|1,0"), line(now-2*H, "b|2,0"), line(now-H, "c|1")}
	for _, bad := range []string{line(now, "b|1"), line(now+MaxAhead+1, "r|"), line(now, "K|"), "\n", line(now, "C|"+strings.Repeat("1;", 1000)+"1")} {
		ls := append(append([]string{}, good...), bad)
		at(now)
		testing.SetRealm(testing.NewUserRealm(alice))
		uassert.AbortsContains(t, cur, "log entry 3: ", func() { Collect(cross(cur), strings.Join(ls, "\n")) }, bad)
		uassert.True(t, before == *get(alice), bad)
		uassert.Equal(t, res, SeasonResult(1))
		uassert.Equal(t, ps, PlayerSeason(alice))
	}
	out := collectAt(cur, alice, now, good...)
	uassert.True(t, strings.HasPrefix(out, head(3)), out)
	uassert.Equal(t, before.collects+1, get(alice).collects)
}

// collects counts the Collects that went through, skipped lines or not,
// across seasons; Join and an aborted Collect do not count.
func TestCollectCounter(cur realm, t *testing.T) {
	open()
	j := S + D
	joinAt(cur, alice, j)
	uassert.Equal(t, 0, get(alice).collects)
	collectAt(cur, alice, j+H)
	uassert.Equal(t, 1, get(alice).collects)
	collectAt(cur, alice, j+2*H, line(j, "s|1"), line(j+90*60000, "s|99"))
	uassert.Equal(t, 2, get(alice).collects)
	at(j + 3*H)
	testing.SetRealm(testing.NewUserRealm(alice))
	uassert.AbortsContains(t, cur, "unknown op", func() { Collect(cross(cur), line(j+3*H, "q|")) })
	uassert.Equal(t, 2, get(alice).collects)
	joinAt(cur, alice, j+4*H)
	uassert.Equal(t, 2, get(alice).collects)
	collectAt(cur, alice, S+30*D) // season 2: the rollover Collect counts too
	uassert.Equal(t, 3, get(alice).collects)
	uassert.Equal(t, 2, get(alice).season)
}

// A Collect in the same ms as the Join changes nothing but the count: the
// claim mines nothing and every line is before the last Collect.
func TestCollectAtJoinMillisecond(cur realm, t *testing.T) {
	open()
	j := S + 3*D + 17
	joinAt(cur, alice, j)
	st := State(alice)
	proj := get(alice).proj
	out := collectAt(cur, alice, j, line(j, "s|1"), line(j-1, "s|1"))
	uassert.True(t, strings.HasPrefix(out, head(0, sk(0, ErrBeforeCollect), sk(1, ErrBeforeCollect))), out)
	uassert.Equal(t, st, State(alice))
	uassert.Equal(t, proj, get(alice).proj)
	uassert.Equal(t, j, get(alice).lastCollect)
}

// The rollover is the same whether a Join or a Collect makes it: two
// players with the same season-1 farm come back at the same block time,
// one with each, and get the same season-2 farm and projection.
func TestJoinAndCollectRolloverAgree(cur realm, t *testing.T) {
	open()
	j := S + 5*D
	joinAt(cur, alice, j)
	joinAt(cur, bob, j)
	setValue(alice, 700000) // Silver: two start cards
	setValue(bob, 700000)
	now := S + 30*D + 5*H
	at(now)
	testing.SetRealm(testing.NewUserRealm(alice))
	out := Join(cross(cur))
	collectAt(cur, bob, now)
	uassert.Equal(t, State(bob), out)
	uassert.Equal(t, State(bob), State(alice))
	pa, pb := get(alice), get(bob)
	uassert.Equal(t, pb.farm, pa.farm)
	uassert.Equal(t, pb.proj, pa.proj)
	uassert.Equal(t, 2, pa.season)
	uassert.Equal(t, now, pa.lastCollect)
	uassert.Equal(t, "Silver", farm(alice).History[0].Badge)
	uassert.Equal(t, 2, len(farm(alice).Cards))
	uassert.Equal(t, 2, recOf(2).ladder.Players)
	uassert.Equal(t, 2, recOf(1).ladder.Players) // season 1 keeps both results
}

// Determinism: two players who join in the same ms and send the same log
// at the same block time end with the same farm, projection and result.
func TestSameLogSameFarm(cur realm, t *testing.T) {
	open()
	j := S + 8*D + 123
	joinAt(cur, alice, j)
	joinAt(cur, bob, j)
	fund(alice, 40000, 50000)
	fund(bob, 40000, 50000)
	now := j + 20*H
	lines := []string{line(j+H, "b|6,1"), line(j+2*H, "o|1"), line(j+2*H, "r|"), line(j+3*H, "C|1-3"),
		line(j+4*H, "w|0,5,0"), line(j+5*H, "u|"), line(j+6*H, "m|"), line(j+7*H, "s|2"), line(j+8*H, "o|0")}
	outA := collectAt(cur, alice, now, lines...)
	outB := collectAt(cur, bob, now, lines...)
	uassert.Equal(t, outA, outB)
	uassert.Equal(t, State(alice), State(bob))
	uassert.Equal(t, get(alice).farm, get(bob).farm)
	uassert.Equal(t, PlayerSeason(alice), PlayerSeason(bob))
	uassert.True(t, !strings.HasPrefix(outA, `{"applied":0,`), outA)
}

// lcg is a small seeded generator for reproducible random logs.
type lcg struct{ s uint64 }

func (r *lcg) next(n int) int {
	r.s = r.s*6364136223846793005 + 1442695040888963407
	return int((r.s >> 33) % uint64(n))
}

// randomLog writes a random log of n lines for a Collect at block time now
// after the last Collect at after, and replays it on d with the realm's
// documented rules, independently stated here: a line is replayed at
// min(ts, now); it is skipped when that is at or before after, more than
// MaxBackdate before now, or before the last line replayed, else the
// economy decides. Returns the lines and the expected Collect result head.
func randomLog(r *lcg, d *eco.State, n int, after, now int64) ([]string, string) {
	lines := []string{}
	skipped := []string{}
	applied := 0
	prev := after    // the last replayed (clamped) time
	prevRaw := after // the timestamp of the line before
	span := (now - after) / int64(n)
	for i := 0; i < n; i++ {
		var raw int64
		switch k := r.next(24); {
		case k == 0 && i < 2:
			raw = after - int64(r.next(int(H))) // at or before the last Collect
		case k == 1:
			raw = prevRaw - 1 - int64(r.next(int(H))) // earlier than the line before
		case k == 2:
			raw = prevRaw // same ms as the line before
		case k < 12 && i == n-1:
			raw = now + int64(r.next(int(MaxAhead)+1)) // device clock ahead
		default:
			raw = prevRaw + 1 + int64(r.next(int(span)))
		}
		if raw > now+MaxAhead {
			raw = now
		}
		prevRaw = raw
		ts := raw
		if ts > now {
			ts = now
		}
		id := func() int { return 1 + r.next(d.NextID+1) }
		var text string
		var do func() error
		switch r.next(12) {
		case 0, 1, 2:
			ty, rgb := 1+r.next(8), r.next(4)/3
			text = "b|" + strconv.Itoa(ty) + "," + strconv.Itoa(rgb)
			do = func() error { _, e := d.BuyCard(ty, ts, rgb == 1); return e }
		case 3:
			k := r.next(4)
			text = "o|" + strconv.Itoa(k)
			do = func() error { _, e := d.BuyOffer(k, ts); return e }
		case 4:
			x := id()
			text = "s|" + strconv.Itoa(x)
			do = func() error { _, e := d.SellCard(x, ts); return e }
		case 5:
			x := id()
			text = "c|" + strconv.Itoa(x)
			do = func() error { _, e := d.Overclock(x, ts); return e }
		case 6, 7:
			a := id()
			b := a + r.next(3)
			ids := []int{}
			if r.next(2) == 0 {
				text = "C|" + strconv.Itoa(a) + "-" + strconv.Itoa(b)
				for x := a; x <= b; x++ {
					ids = append(ids, x)
				}
			} else {
				text = "C|" + strconv.Itoa(b) + ";" + strconv.Itoa(a)
				ids = []int{b, a}
			}
			do = func() error { _, e := d.OCMany(ids, ts); return e }
		case 8:
			rig, ty, rgb := r.next(len(d.Rigs)+1), 1+r.next(4), r.next(4)/3
			text = "w|" + strconv.Itoa(rig) + "," + strconv.Itoa(ty) + "," + strconv.Itoa(rgb)
			do = func() error { _, e := d.RigSwap(rig, ty, ts, rgb == 1); return e }
		case 9:
			text = "r|"
			do = func() error { _, e := d.BuyRig(ts); return e }
		case 10:
			text = "m|"
			do = func() error { _, e := d.MoveRoom(ts); return e }
		default:
			text = "u|"
			do = func() error { _, e := d.UpgradeWatch(ts); return e }
		}
		lines = append(lines, line(raw, text))
		msg := ""
		switch {
		case ts <= after:
			msg = ErrBeforeCollect
		case ts < now-MaxBackdate:
			msg = ErrTooOld
		case ts < prev:
			msg = ErrOutOfOrder
		default:
			prev = ts
			if err := do(); err != nil {
				msg = err.Error()
			}
		}
		if msg == "" {
			applied++
		} else {
			skipped = append(skipped, sk(i, msg))
		}
	}
	return lines, head(applied, skipped...)
}

// Property: for random logs (every op, refusals, stale, out-of-order,
// equal and clamped timestamps, a 4-day absence), Collect gives exactly the
// farm, the result and the projection of replaying the same actions on the
// package from the stored farm and claiming at the same block times.
func TestRandomLogsMatchPackage(cur realm, t *testing.T) {
	for _, seed := range []uint64{1, 42, 2026} {
		open()
		r := &lcg{seed}
		j := S + D + int64(r.next(int(D)))
		joinAt(cur, alice, j)
		d := fund(alice, 20000+float64(r.next(40000)), 100000+float64(r.next(200000)))
		last := j
		applied := 0
		for round := 0; round < 6; round++ {
			gap := 2*H + int64(r.next(int(22*H)))
			if round == 3 {
				gap = 4 * D // some lines are too old
			}
			now := last + gap
			lines, want := randomLog(r, d, 8+r.next(8), last, now)
			out := collectAt(cur, alice, now, lines...)
			d.Claim(now)
			where := "seed " + strconv.FormatUint(seed, 10) + " round " + strconv.Itoa(round)
			uassert.Equal(t, want+`"season":1,"projection":`+i64(projOf(d))+`}`, out, where+"\n"+strings.Join(lines, "\n"))
			uassert.Equal(t, d.JSON(), State(alice), where)
			uassert.Equal(t, now, get(alice).lastCollect, where)
			applied += len(lines) - strings.Count(out, `{"i":`)
			last = now
			// The next Collect starts from the stored farm, as the realm
			// does: a decoded farm walks its rigs afresh, and the order of
			// its card groups (hence the last bit of a float sum) can differ
			// from that of a state kept in memory across Collects.
			d, _ = eco.Decode(eco.Encode(d))
		}
		uassert.True(t, applied >= 25, "seed "+strconv.FormatUint(seed, 10)+": only "+strconv.Itoa(applied)+" lines applied")
	}
}

// A card id range a-b replays exactly like the listed ids a;…;b.
func TestRangeExpandsLikeList(cur realm, t *testing.T) {
	open()
	j := S + 2*D
	ps := []address{alice, bob, carol}
	for _, a := range ps {
		joinAt(cur, a, j)
		fund(a, 20000, 0)
	}
	now := j + 10*H
	buys := []string{line(j+H, "b|1,0"), line(j+H, "b|1,0")}
	for i, oc := range []string{"C|1-3", "C|1;2;3", "C|1;2-3"} {
		collectAt(cur, ps[i], now, append(buys, line(j+2*H, oc))...)
	}
	uassert.Equal(t, State(alice), State(bob))
	uassert.Equal(t, State(alice), State(carol))
	for id := 1; id <= 3; id++ {
		uassert.Equal(t, 1, farm(alice).Cards[id].OC)
	}
}

// An empty ocMany line is well-formed; the economy refuses it, like the
// client does.
func TestEmptyOCManyLineReplayed(cur realm, t *testing.T) {
	open()
	j := S + D
	joinAt(cur, alice, j)
	now := j + 5*H
	out := collectAt(cur, alice, now, line(now-H, "C|"))
	uassert.True(t, strings.HasPrefix(out, head(0, sk(0, eco.ErrNoOCGain.Error()))), out)
	d := joined(j)
	_, err := d.OCMany([]int{}, now-H)
	uassert.ErrorIs(t, err, eco.ErrNoOCGain)
	d.Claim(now)
	uassert.Equal(t, d.JSON(), State(alice))
}

// Leading zeros in a timestamp or an argument change nothing.
func TestLeadingZerosReplayAlike(cur realm, t *testing.T) {
	open()
	j := S + D
	joinAt(cur, alice, j)
	joinAt(cur, bob, j)
	fund(alice, 5000, 1000)
	fund(bob, 5000, 1000)
	now := j + 9*H
	ts := i64(j + H)
	outA := collectAt(cur, alice, now, ts+"|b|1,0", ts+"|c|2", ts+"|w|0,2,0")
	outB := collectAt(cur, bob, now, "00"+ts+"|b|000000001,0", ts+"|c|0002", ts+"|w|00,02,0")
	uassert.Equal(t, outA, outB)
	uassert.True(t, strings.HasPrefix(outA, head(3)), outA)
	uassert.Equal(t, State(alice), State(bob))
}

// The stored farm is as of the last Join or Collect: reading it later, even
// after the season ended, returns the same state and projection.
func TestStateIsTimeIndependent(cur realm, t *testing.T) {
	open()
	j := S + 3*D
	joinAt(cur, alice, j)
	collectAt(cur, alice, j+6*H, line(j+H, "s|1"))
	st, proj := State(alice), get(alice).proj
	for _, tm := range []int64{j + 6*H, j + 3*D, S + 28*D - 1, S + 28*D, S + 200*D} {
		at(tm)
		uassert.Equal(t, st, State(alice), i64(tm))
		uassert.True(t, strings.Contains(PlayerSeason(alice), `"season":1,"projection":`+i64(proj)+`,`), PlayerSeason(alice))
	}
}

// Reads never write: queries and pages about seasons nobody played, and
// about addresses that never joined, store nothing.
func TestReadsCreateNoRecords(cur realm, t *testing.T) {
	open()
	at(S + 3*28*D + D)
	for n := 1; n <= 5; n++ {
		SeasonResult(n)
		Render("season/" + strconv.Itoa(n))
	}
	uassert.Equal(t, "", State(alice))
	uassert.Equal(t, "", PlayerSeason(alice))
	Render(alice.String())
	Render("")
	Season()
	uassert.Equal(t, 0, seasons.Size())
	uassert.Equal(t, 0, players.Size())
}

// A projection is never negative: a farm whose value went below zero
// projects 0 and counts as a result below Copper.
func TestProjectionClampsNegative(cur realm, t *testing.T) {
	open()
	joinAt(cur, alice, S+D)
	setValue(alice, -250000)
	uassert.Equal(t, int64(0), get(alice).proj)
	uassert.Equal(t, `{"season":1,"projection":0,"badge":"","final":false,"players":1,"ahead":0,"tied":1}`, PlayerSeason(alice))
	l := recOf(1).ladder
	uassert.Equal(t, 1, l.Players)
	uassert.Equal(t, 0, l.Counted)
}

// A player is one entry of the season's ladder however often they Join and
// Collect; the entry moves with the projection.
func TestRejoinKeepsOneLadderEntry(cur realm, t *testing.T) {
	open()
	j := S + D
	joinAt(cur, alice, j)
	joinAt(cur, alice, j+H)
	collectAt(cur, alice, j+2*H)
	joinAt(cur, alice, j+3*H)
	l := &rec(1).ladder
	uassert.Equal(t, 1, l.Players)
	setValue(alice, 3.5e6)
	collectAt(cur, alice, j+4*H)
	joinAt(cur, alice, j+5*H)
	uassert.Equal(t, 1, l.Players)
	uassert.Equal(t, 1, l.Counted)
	uassert.Equal(t, 1, l.PearlPlus)
	a, ti := l.Place(get(alice).proj)
	uassert.Equal(t, 0, a)
	uassert.Equal(t, 1, ti)
}
