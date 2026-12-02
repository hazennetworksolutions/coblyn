package miner

import (
	"strconv"
	"strings"
	"testing"

	"gno.land/p/nt/avl/v0"
	"gno.land/p/nt/testutils/v0"
	"gno.land/p/nt/uassert/v0"

	eco "gno.land/p/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2"
)

// S is the start of season 1 in these tests (2026-01-01 00:00 UTC, ms).
const S = int64(1767225600000)

const (
	H = eco.Hour
	D = eco.Day
)

var (
	alice = testutils.TestAddress("alice")
	bob   = testutils.TestAddress("bob")
	carol = testutils.TestAddress("carol")
	dave  = testutils.TestAddress("dave")
)

// firstAdmin is the admin the realm is deployed with.
var firstAdmin = address("g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06")

// tail ends the Season() JSON of a realm that is not halted and has no
// successor.
const tail = `,"halted":false,"haltReason":"","successor":""}`

func reset() {
	start = 0
	players = avl.Tree{}
	testNow = 0
	seasons = avl.Tree{}
	admin = firstAdmin
	pendingAdmin = ""
	halted = false
	haltReason = ""
	successor = ""
}

func at(ms int64) { testNow = ms }

func i64(x int64) string { return strconv.FormatInt(x, 10) }

func get(a address) *player { return players.Get(a.String()).(*player) }

// farm decodes the player's stored farm.
func farm(a address) *eco.State { return farmOf(get(a)) }

// setValue gives the player's farm the value v and nothing left to mine
// before its season end, so v (rounded) is also its projection; the
// season's ladder follows.
func setValue(a address, v float64) {
	p := get(a)
	st := farmOf(p)
	st.Value = v
	st.Last = st.SeasonEnd()
	st.LastClaim = st.Last
	save(p, st, false)
}

// joined builds, directly on the package, the state Join creates at t.
func joined(t int64) *eco.State {
	st := eco.NewState(t)
	st.Season = seasonAt(t)
	st.SeasonStart = seasonStartOf(st.Season)
	return st
}

func line(ts int64, rest string) string { return i64(ts) + "|" + rest }

func TestStartAndSeason(cur realm, t *testing.T) {
	reset()
	at(S - 10*D)
	uassert.Equal(t, `{"start":0,"season":0,"seasonStart":0,"seasonEnd":0,"day":0,"players":0,"rules":2`+tail, Season())
	uassert.True(t, strings.Contains(Render(""), "The first season has not started yet."))
	testing.SetRealm(testing.NewUserRealm(alice))
	uassert.AbortsContains(t, cur, "has not started", func() { Join(cross(cur)) })
	testing.SetRealm(testing.NewUserRealm(alice))
	uassert.AbortsContains(t, cur, "admin only", func() { Start(cross(cur), S) })
	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.AbortsContains(t, cur, "bad start time", func() { Start(cross(cur), 0) })
	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.AbortsContains(t, cur, "start time is in the past", func() { Start(cross(cur), S-10*D-1) })
	testing.SetRealm(testing.NewUserRealm(admin))
	Start(cross(cur), S+D)
	testing.SetRealm(testing.NewUserRealm(admin))
	Start(cross(cur), S) // may still change before it begins
	uassert.Equal(t, `{"start":`+i64(S)+`,"season":0,"seasonStart":0,"seasonEnd":0,"day":0,"players":0,"rules":2`+tail, Season())
	uassert.True(t, strings.Contains(Render(""), "Season 1 opens 2026-01-01 00:00:00 UTC."))
	testing.SetRealm(testing.NewUserRealm(alice))
	uassert.AbortsContains(t, cur, "has not started", func() { Join(cross(cur)) })

	at(S + 3*D + 5)
	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.AbortsContains(t, cur, "season already running", func() { Start(cross(cur), S+10*D) })
	uassert.Equal(t, `{"start":`+i64(S)+`,"season":1,"seasonStart":`+i64(S)+`,"seasonEnd":`+i64(S+28*D)+`,"day":4,"players":0,"rules":2`+tail, Season())
	at(S + 30*D)
	uassert.Equal(t, `{"start":`+i64(S)+`,"season":2,"seasonStart":`+i64(S+28*D)+`,"seasonEnd":`+i64(S+56*D)+`,"day":3,"players":0,"rules":2`+tail, Season())
	uassert.Equal(t, 3, seasonAt(S+56*D))
	uassert.Equal(t, 2, seasonAt(S+56*D-1))
}

// open: season 1 starts at S (Start itself is tested above).
func open() {
	reset()
	start = S
}

func TestJoin(cur realm, t *testing.T) {
	open()
	j := S + 10*D + 7
	at(j)
	testing.SetRealm(testing.NewUserRealm(alice))
	out := Join(cross(cur))
	uassert.Equal(t, joined(j).JSON(), out)
	uassert.Equal(t, out, State(alice))
	p := get(alice)
	st := farm(alice)
	uassert.Equal(t, 1, st.Season)
	uassert.Equal(t, 1, p.season)
	uassert.Equal(t, S, st.SeasonStart)
	uassert.Equal(t, j, st.Born)
	uassert.Equal(t, j, st.Last)
	uassert.Equal(t, j, st.LastClaim)
	uassert.Equal(t, j, p.lastCollect)
	uassert.Equal(t, eco.Encode(joined(j)), p.farm)
	// the projection: the fresh farm mines its 12 h window and stops
	d := joined(j)
	d.Settle(S + 28*D)
	uassert.True(t, d.Value > 0)
	uassert.Equal(t, int64(eco.JSRound(d.Value)), p.proj)
	uassert.Equal(t, `{"season":1,"projection":`+i64(p.proj)+`,"badge":"","final":false,"players":1,"ahead":0,"tied":1}`, PlayerSeason(alice))
	uassert.Equal(t, "", PlayerSeason(bob))

	// Joining again changes nothing.
	at(j + 5*H)
	testing.SetRealm(testing.NewUserRealm(alice))
	uassert.Equal(t, out, Join(cross(cur)))
	uassert.Equal(t, 1, players.Size())

	// Not through another realm.
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/test/proxy"))
	uassert.AbortsContains(t, cur, "join directly from a wallet", func() { Join(cross(cur)) })
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/test/proxy"))
	uassert.AbortsContains(t, cur, "collect directly from a wallet", func() { Collect(cross(cur), "") })

	// Collect before Join.
	uassert.Equal(t, "", State(bob))
	testing.SetRealm(testing.NewUserRealm(bob))
	uassert.AbortsContains(t, cur, "join first", func() { Collect(cross(cur), "") })
	uassert.True(t, strings.Contains(Season(), `"players":1`))
}

func TestLogValidation(cur realm, t *testing.T) {
	open()
	j := S + D
	at(j)
	testing.SetRealm(testing.NewUserRealm(alice))
	Join(cross(cur))
	now := j + 12*H
	at(now)
	before := State(alice)

	many := []string{}
	for i := 0; i < MaxLogLines+1; i++ {
		many = append(many, line(j+1+int64(i), "s|99"))
	}
	cases := []struct{ log, want string }{
		{"123", "log entry 0: want ts|op|args"},
		{line(j+5, "2|3|4"), "unknown op"},
		{line(j+5, "r"), "log entry 0: want ts|op|args"},
		{line(j+5, "b|1,0,1"), "want 2 comma separated integers"},
		{line(j+5, "s|-1"), "arguments must be integers"},
		{line(j+5, "s|1234567890"), "arguments must be integers"},
		{line(j+5, "C|1;"), "card ids must be integers"},
		{"12345678901234567|r|", "timestamp must be an integer"},
		{line(j+5, "r|") + "\n\n", "log entry 1: want ts|op|args"},
		{"\n", "log entry 0: want ts|op|args"},
		{"1.5|r|", "timestamp must be an integer"},
		{"abc|r|", "timestamp must be an integer"},
		{line(j+5, "x|"), "unknown op"},
		{line(j+5, "bb|"), "unknown op"},
		{line(j+5, "|"), "want ts|op|args"},
		{line(j+5, "||"), "unknown op"},
		{line(j+5, "K|"), "claims cannot be logged"},
		{line(now+MaxAhead+1, "r|"), "timestamp is in the future"},
		{line(j+5, "r|") + "\n" + line(now+MaxAhead+1, "r|"), "log entry 1: timestamp is in the future"},
		{line(j+5, "b|1"), "want 2 comma separated integers"},
		{line(j+5, "b|1,2"), "rgb must be 0 or 1"},
		{line(j+5, "w|0,1,5"), "rgb must be 0 or 1"},
		{line(j+5, "s|x"), "arguments must be integers"},
		{line(j+5, "s|"), "arguments must be integers"},
		{line(j+5, "C|1;a"), "card ids must be integers"},
		{line(j+5, "C|1-"), "card ids must be integers"},
		{line(j+5, "C|1-;2"), "card ids must be integers"},
		{line(j+5, "C|1--2"), "card ids must be integers"},
		{line(j+5, "C|-2"), "card ids must be integers"},
		{line(j+5, "C|1-2-3"), "card ids must be integers"},
		{line(j+5, "C|5-3"), "a card id range must ascend"},
		{line(j+5, "C|1-1000000000"), "card ids must be integers"},
		{line(j+5, "C|1-999999999"), "too many card ids: at most 1000"},
		{line(j+5, "C|7;1-1000"), "too many card ids"},
		{line(j+5, "C|" + strings.Repeat("1;", 1000) + "1"), "too many card ids"},
		{line(j+5, "r|1"), "this op takes no arguments"},
		{strings.Join(many, "\n"), "at most 500 actions"},
		{line(j+5, "C|"+strings.Repeat("1;", 10000)+"1"), "at most 20000 bytes"},
	}
	for _, c := range cases {
		testing.SetRealm(testing.NewUserRealm(alice))
		uassert.AbortsContains(t, cur, c.want, func() { Collect(cross(cur), c.log) }, c.log[:minInt(len(c.log), 40)])
	}
	uassert.Equal(t, before, State(alice)) // nothing was applied

	// Exactly 500 lines (and a trailing newline) are fine; every one is
	// refused by the economy and reported, none aborts.
	testing.SetRealm(testing.NewUserRealm(alice))
	out := Collect(cross(cur), strings.Join(many[:MaxLogLines], "\n")+"\n")
	uassert.True(t, strings.HasPrefix(out, `{"applied":0,"skipped":[{"i":0,"err":"No such card"},{"i":1,"err":"No such card"}`), out[:80])
	uassert.True(t, strings.Contains(out, `{"i":499,"err":"No such card"}],"season":`), out[len(out)-80:])
}

// C lines may give id ranges a-b (a <= b), expanded in place.
func TestLogIDRanges(t *testing.T) {
	now := int64(1000000)
	acts := parseLog("10|C|3;5-8;2;9-9\n11|C|1-1000\n12|C|\n13|C|4-5", 0, now)
	uassert.Equal(t, 4, len(acts))
	uassert.Equal(t, "3,5,6,7,8,2,9", intsJoin(acts[0].ids))
	uassert.Equal(t, 1000, len(acts[1].ids))
	uassert.Equal(t, 1000, acts[1].ids[999])
	uassert.Equal(t, 0, len(acts[2].ids))
	uassert.Equal(t, "4,5", intsJoin(acts[3].ids))
}

func intsJoin(a []int) string {
	s := ""
	for i, x := range a {
		if i > 0 {
			s += ","
		}
		s += strconv.Itoa(x)
	}
	return s
}

func minInt(a, b int) int {
	if a < b {
		return a
	}
	return b
}

// A device clock may run up to 2 minutes ahead: such actions are replayed
// at block time.
func TestClockAhead(cur realm, t *testing.T) {
	open()
	j := S + D
	at(j)
	testing.SetRealm(testing.NewUserRealm(alice))
	Join(cross(cur))
	now := j + 12*H
	at(now)
	testing.SetRealm(testing.NewUserRealm(alice))
	out := Collect(cross(cur), line(now-1000, "s|99")+"\n"+line(now+MaxAhead, "s|1"))
	uassert.True(t, strings.HasPrefix(out, `{"applied":1,"skipped":[{"i":0,"err":"No such card"}],`), out)

	d := joined(j)
	d.SellCard(99, now-1000)
	d.SellCard(1, now) // clamped to block time
	d.Claim(now)
	uassert.Equal(t, d.JSON(), State(alice))
	uassert.Equal(t, now, farm(alice).Last)

	// Clamped timestamps still have to be after the last Collect, or the
	// line is skipped.
	testing.SetRealm(testing.NewUserRealm(alice))
	out = Collect(cross(cur), line(now+1000, "r|"))
	uassert.True(t, strings.HasPrefix(out, `{"applied":0,"skipped":[{"i":0,"err":"Before the last Collect"}],`), out)
	at(now + H)
	testing.SetRealm(testing.NewUserRealm(alice))
	uassert.AbortsContains(t, cur, "in the future", func() { Collect(cross(cur), line(now+H+MaxAhead+1, "r|")) })
}

// Collect gives the same state as replaying the same actions directly on
// the package, and reports refused actions with the package's message.
func TestReplayMatchesPackage(cur realm, t *testing.T) {
	open()
	j := S + 2*H + 17
	at(j)
	testing.SetRealm(testing.NewUserRealm(alice))
	Join(cross(cur))
	d := joined(j)

	tc := j
	for k := 0; k < 8; k++ { // collect every 12 h for 4 days
		tc += 12 * H
		at(tc)
		testing.SetRealm(testing.NewUserRealm(alice))
		Collect(cross(cur), "")
		d.Claim(tc)
	}
	uassert.Equal(t, d.JSON(), State(alice))

	steps := []struct {
		line string
		do   func(ts int64) error
	}{
		{"b|1,0", func(ts int64) error { _, e := d.BuyCard(1, ts, false); return e }},
		{"b|1,0", func(ts int64) error { _, e := d.BuyCard(1, ts, false); return e }},
		{"u|", func(ts int64) error { _, e := d.UpgradeWatch(ts); return e }},
		{"c|2", func(ts int64) error { _, e := d.Overclock(2, ts); return e }},
		{"C|2;3;2;1", func(ts int64) error { _, e := d.OCMany([]int{2, 3, 2, 1}, ts); return e }},
		{"r|", func(ts int64) error { _, e := d.BuyRig(ts); return e }},
		{"o|0", func(ts int64) error { _, e := d.BuyOffer(0, ts); return e }},
		{"o|1", func(ts int64) error { _, e := d.BuyOffer(1, ts); return e }},
		{"m|", func(ts int64) error { _, e := d.MoveRoom(ts); return e }},
		{"b|5,1", func(ts int64) error { _, e := d.BuyCard(5, ts, true); return e }},
		{"b|3,1", func(ts int64) error { _, e := d.BuyCard(3, ts, true); return e }},
		{"w|0,1,0", func(ts int64) error { _, e := d.RigSwap(0, 1, ts, false); return e }},
		{"s|1", func(ts int64) error { _, e := d.SellCard(1, ts); return e }},
		{"s|99", func(ts int64) error { _, e := d.SellCard(99, ts); return e }},
		{"b|1,0", func(ts int64) error { _, e := d.BuyCard(1, ts, false); return e }},
	}
	lines := []string{}
	skipped := []string{}
	applied := 0
	for i, s := range steps {
		ts := tc + int64(i+1)*61000 + 3*H
		lines = append(lines, line(ts, s.line))
		if err := s.do(ts); err != nil {
			skipped = append(skipped, `{"i":`+strconv.Itoa(i)+`,"err":"`+err.Error()+`"}`)
		} else {
			applied++
		}
	}
	tc += 20 * H
	at(tc)
	d.Claim(tc)
	testing.SetRealm(testing.NewUserRealm(alice))
	out := Collect(cross(cur), strings.Join(lines, "\n"))
	uassert.Equal(t, d.JSON(), State(alice))
	d.Settle(S + 28*D)
	want := `{"applied":` + strconv.Itoa(applied) + `,"skipped":[` + strings.Join(skipped, ",") +
		`],"season":1,"projection":` + i64(int64(eco.JSRound(d.Value))) + `}`
	uassert.Equal(t, want, out)
	uassert.True(t, applied >= 3, out)
	uassert.True(t, strings.Contains(out, `"err":"No such card"`), out)
	uassert.True(t, strings.Contains(out, `"err":"Not enough BLK"`), out)
}

// Mining stops 12 h after the last collect (the base monitoring tier):
// collecting after 3 days mines only those 12 h.
func TestMonitoringWindow(cur realm, t *testing.T) {
	open()
	j := S + D + 3*H
	at(j)
	testing.SetRealm(testing.NewUserRealm(alice))
	Join(cross(cur))
	at(j + 3*D)
	testing.SetRealm(testing.NewUserRealm(alice))
	Collect(cross(cur), "")
	p := farm(alice)

	d12 := joined(j)
	d12.Settle(j + 12*H)
	d11 := joined(j)
	d11.Settle(j + 11*H)
	uassert.True(t, d12.Mined > d11.Mined && d11.Mined > 0)
	uassert.Equal(t, d12.Mined, p.Mined)
	uassert.Equal(t, d12.Value, p.Value)
	uassert.Equal(t, j+3*D, p.LastClaim)
	uassert.Equal(t, 30+d12.Mined, p.Wallet)
}

// rolled replays the realm's season rollover directly on the package (for
// results below Pearl, where the rank badge is the threshold badge).
func rolled(st *eco.State, n int, at int64) *eco.State {
	next := st.NewSeason(st.SeasonEnd(), "")
	next.Season = n
	next.SeasonStart = seasonStartOf(n)
	next.Born = next.SeasonStart
	next.Last = at
	next.LastClaim = at
	return next
}

// projOf: the projection of a farm, computed on a copy.
func projOf(st *eco.State) int64 {
	c, err := eco.Decode(eco.Encode(st))
	if err != nil {
		panic(err.Error())
	}
	c.Settle(c.SeasonEnd())
	return int64(eco.JSRound(c.Value))
}

func TestSeasonRollover(cur realm, t *testing.T) {
	open()
	j := S + 20*D
	at(j)
	testing.SetRealm(testing.NewUserRealm(alice))
	Join(cross(cur))
	d := joined(j)
	t1 := S + 27*D
	at(t1)
	testing.SetRealm(testing.NewUserRealm(alice))
	Collect(cross(cur), "")
	d.Claim(t1)
	setValue(alice, 120000) // Copper, nothing more to mine
	d.Value = 120000
	d.Last = d.SeasonEnd()
	d.LastClaim = d.Last
	uassert.Equal(t, int64(120000), get(alice).proj)

	// The next Collect is in season 2. A line from the last hour of season
	// 1 is too late now (the season ended before it reached the chain), a
	// line dated in season 2 is skipped as well: the farm enters season 2
	// at block time.
	a0 := S + 28*D - H
	a1 := S + 29*D
	now := S + 30*D
	at(now)
	testing.SetRealm(testing.NewUserRealm(alice))
	out := Collect(cross(cur), line(a0, "s|1")+"\n"+line(a1, "s|2"))
	d = rolled(d, 2, now)
	d.Claim(now)
	uassert.Equal(t, d.JSON(), State(alice))
	uassert.True(t, strings.HasPrefix(out,
		`{"applied":0,"skipped":[{"i":0,"err":"Season ended"},{"i":1,"err":"After your season ended"}],`), out)
	uassert.True(t, strings.HasSuffix(out, `,"season":2,"projection":`+i64(projOf(d))+`}`), out)
	st := farm(alice)
	uassert.Equal(t, 2, st.Season)
	uassert.Equal(t, 2, get(alice).season)
	uassert.Equal(t, S+28*D, st.SeasonStart)
	uassert.Equal(t, S+28*D, st.Born) // a returning player is no newcomer
	uassert.Equal(t, now, st.LastClaim)
	uassert.Equal(t, 1, len(st.History))
	uassert.Equal(t, 1, st.History[0].Season)
	uassert.Equal(t, 120000.0, st.History[0].Value)
	uassert.Equal(t, "Copper", st.History[0].Badge)
	uassert.Equal(t, 2, len(st.Cards)) // Copper starts with two Spark Lite cards
	uassert.Equal(t, 1.0, st.Boost(st.DayOf(now)))
	uassert.True(t, recOf(1).final) // the rollover stored season 1's cutoffs
	uassert.True(t, strings.HasPrefix(SeasonResult(1), `{"season":1,"ended":true,"players":1,"counted":1,"pearlPlus":0,`), SeasonResult(1))
	uassert.True(t, strings.HasPrefix(SeasonResult(2), `{"season":2,"ended":false,"players":1,"counted":0,`), SeasonResult(2))

	// A player away for several seasons gets one history entry (the
	// season played) and lands in the current season.
	at(S + D)
	testing.SetRealm(testing.NewUserRealm(bob))
	Join(cross(cur))
	at(S + 3*28*D + 5*D)
	testing.SetRealm(testing.NewUserRealm(bob))
	out = Collect(cross(cur), "")
	uassert.True(t, strings.Contains(out, `,"season":4,`), out)
	st = farm(bob)
	uassert.Equal(t, 4, st.Season)
	uassert.Equal(t, S+3*28*D, st.SeasonStart)
	uassert.Equal(t, 1, len(st.History))
	uassert.Equal(t, "", st.History[0].Badge)
	uassert.Equal(t, 1, len(st.Cards)) // no badge: one Spark Lite
	uassert.True(t, recOf(3) == nil)  // nobody played season 3
	uassert.Equal(t, 1, recOf(4).ladder.Players)

	// Join also rolls over; actions logged before it cannot be replayed.
	at(S + 2*D)
	testing.SetRealm(testing.NewUserRealm(carol))
	Join(cross(cur))
	jn := S + 29*D
	at(jn)
	testing.SetRealm(testing.NewUserRealm(carol))
	Join(cross(cur))
	uassert.Equal(t, 2, farm(carol).Season)
	uassert.Equal(t, 1, len(farm(carol).History))
	at(jn + H)
	testing.SetRealm(testing.NewUserRealm(carol))
	out = Collect(cross(cur), line(jn-H, "r|"))
	uassert.True(t, strings.HasPrefix(out, `{"applied":0,"skipped":[{"i":0,"err":"Before the last Collect"}],`), out)
}

// A season ends to the millisecond: a line dated 1 ms before the end counts
// when it reaches the chain before the end, and is skipped when the
// Collect's block time is at or after the end.
func TestSeasonEndToTheSecond(cur realm, t *testing.T) {
	E := S + 28*D
	for _, c := range []struct {
		at      int64
		applied bool
	}{{E - 1, true}, {E, false}, {E + 1, false}} {
		open()
		at(S + H)
		testing.SetRealm(testing.NewUserRealm(alice))
		Join(cross(cur))
		at(c.at)
		testing.SetRealm(testing.NewUserRealm(alice))
		out := Collect(cross(cur), line(E-1, "s|1"))
		st := farm(alice)
		if c.applied {
			uassert.True(t, strings.HasPrefix(out, `{"applied":1,"skipped":[],`), out)
			uassert.Equal(t, 1, st.Season)
			uassert.Equal(t, 0, len(st.Cards)) // sold
			// the result is fixed now: the next Collect rolls over with it
			p := get(alice).proj
			at(E + 1)
			testing.SetRealm(testing.NewUserRealm(alice))
			out = Collect(cross(cur), line(E-1, "b|1,0"))
			uassert.True(t, strings.HasPrefix(out, `{"applied":0,"skipped":[{"i":0,"err":"Before the last Collect"}],`), out)
			uassert.Equal(t, float64(p), farm(alice).History[0].Value)
		} else {
			uassert.True(t, strings.HasPrefix(out, `{"applied":0,"skipped":[{"i":0,"err":"Season ended"}],`), out)
			uassert.Equal(t, 2, st.Season)
			uassert.Equal(t, 1, len(st.Cards)) // the start card of season 2, untouched
			uassert.Equal(t, 1, len(st.History))
		}
	}
	// A line dated at the end itself is after the season, even from a
	// device clock a little ahead of a block 1 ms before the end.
	open()
	at(S + H)
	testing.SetRealm(testing.NewUserRealm(alice))
	Join(cross(cur))
	at(E - 1)
	testing.SetRealm(testing.NewUserRealm(alice))
	out := Collect(cross(cur), line(E-2, "s|99")+"\n"+line(E, "s|1"))
	uassert.True(t, strings.HasPrefix(out,
		`{"applied":0,"skipped":[{"i":0,"err":"No such card"},{"i":1,"err":"After your season ended"}],`), out)
	uassert.Equal(t, 1, farm(alice).Season)
	uassert.Equal(t, 1, len(farm(alice).Cards))
	// the season clock and the queries agree on the end
	uassert.True(t, strings.Contains(Season(), `"season":1,"seasonStart":`+i64(S)+`,"seasonEnd":`+i64(E)+`,`), Season())
	uassert.True(t, strings.Contains(PlayerSeason(alice), `"final":false,`), PlayerSeason(alice))
	at(E)
	uassert.True(t, strings.Contains(PlayerSeason(alice), `"final":true,`), PlayerSeason(alice))
	uassert.True(t, strings.Contains(Season(), `"season":2,`), Season())
}

// The projection is the actual result: settling the farm to the season end
// gives it, the rollover writes it, and a player who never comes back keeps
// it.
func TestProjectionIsResult(cur realm, t *testing.T) {
	open()
	E := S + 28*D
	j := S + 20*D
	at(j)
	for _, a := range []address{alice, bob} {
		testing.SetRealm(testing.NewUserRealm(a))
		Join(cross(cur))
	}
	d := joined(j)
	// alice plays until 5 h before the end: her 12 h window runs past it
	t1 := E - 5*H
	at(t1)
	lines := []string{line(t1-2*H, "b|1,0"), line(t1-H, "b|1,0"), line(t1-H+1, "u|")}
	testing.SetRealm(testing.NewUserRealm(alice))
	out := Collect(cross(cur), strings.Join(lines, "\n"))
	d.BuyCard(1, t1-2*H, false)
	d.BuyCard(1, t1-H, false)
	d.UpgradeWatch(t1 - H + 1)
	d.Claim(t1)
	uassert.Equal(t, d.JSON(), State(alice))
	proj := get(alice).proj
	uassert.Equal(t, projOf(d), proj)
	uassert.True(t, strings.HasSuffix(out, `"projection":`+i64(proj)+`}`), out)
	// the projection mines up to the end and no further: the rest of the
	// window lies after the season
	late, _ := eco.Decode(eco.Encode(d))
	late.Settle(E + 10*H)
	uassert.Equal(t, proj, int64(eco.JSRound(late.Value)))
	// a newcomer joining 5 h before the end (boosted, so it mines): the
	// projection is 5 h of mining, not the 12 h window
	at(E - 5*H)
	testing.SetRealm(testing.NewUserRealm(carol))
	Join(cross(cur))
	c5 := joined(E - 5*H)
	c4 := joined(E - 5*H)
	c5.Settle(E + 7*H)
	c4.Settle(E - H)
	uassert.True(t, c4.Value < c5.Value, "still mining in the last hour")
	uassert.Equal(t, int64(eco.JSRound(c5.Value)), get(carol).proj)
	uassert.Equal(t, `{"season":1,"projection":`+i64(proj)+`,"badge":"","final":false,"players":3,"ahead":0,"tied":3}`, PlayerSeason(alice))

	at(E)
	uassert.Equal(t, `{"season":1,"projection":`+i64(proj)+`,"badge":"","final":true,"players":3,"ahead":0,"tied":3}`, PlayerSeason(alice))
	// alice comes back days later: her history entry is the projection
	at(E + 3*D)
	testing.SetRealm(testing.NewUserRealm(alice))
	Collect(cross(cur), "")
	h := farm(alice).History[0]
	d.Settle(E)
	uassert.Equal(t, float64(proj), h.Value)
	uassert.Equal(t, eco.JSRound(d.Value), h.Value)
	uassert.Equal(t, eco.JSRound(d.Mined), h.Mined)
	uassert.Equal(t, 2, get(alice).season)

	// bob never comes back: his projection from the Join is his result
	b := joined(j)
	b.Settle(E)
	uassert.Equal(t, int64(eco.JSRound(b.Value)), get(bob).proj)
	uassert.Equal(t, `{"season":1,"projection":`+i64(get(bob).proj)+`,"badge":"","final":true,"players":3,"ahead":0,"tied":3}`, PlayerSeason(bob))
	uassert.True(t, strings.Contains(Render(bob.String()), "Ended. Final result: **"+fmtInt(b.Value)+"** · badge: **—**"), Render(bob.String()))
	uassert.True(t, strings.HasPrefix(SeasonResult(1), `{"season":1,"ended":true,"players":3,`), SeasonResult(1))
}

// A player who joins mid-season gets the newcomer boost; one who joins on
// day 0 does not.
func TestNewcomerBoost(cur realm, t *testing.T) {
	open()
	at(S + H)
	testing.SetRealm(testing.NewUserRealm(alice))
	Join(cross(cur))
	jb := S + 10*D
	at(jb)
	testing.SetRealm(testing.NewUserRealm(bob))
	Join(cross(cur))
	pa, pb := farm(alice), farm(bob)
	ba := pa.Boost(pa.DayOf(jb))
	bb := pb.Boost(pb.DayOf(jb))
	uassert.True(t, ba < 1.01, strconv.FormatFloat(ba, 'g', -1, 64))
	uassert.True(t, bb > 3, strconv.FormatFloat(bb, 'g', -1, 64)) // 1 + 3·10/14

	at(jb + 12*H)
	testing.SetRealm(testing.NewUserRealm(bob))
	Collect(cross(cur), "")
	plain := joined(jb)
	plain.Born = S // same farm, not a newcomer
	plain.Claim(jb + 12*H)
	uassert.True(t, farm(bob).Mined > 2*plain.Mined)
}


func TestRender(cur realm, t *testing.T) {
	open()
	at(S + 5*D + H)
	for _, a := range []address{alice, bob, carol, dave} {
		testing.SetRealm(testing.NewUserRealm(a))
		Join(cross(cur))
	}
	setValue(alice, 300000)
	setValue(bob, 4.5e6)
	setValue(carol, 3.5e6)
	setValue(dave, 5.3e6) // Diamond; bob Sapphire; carol Pearl

	r := Render("")
	for _, want := range []string{
		"Season **1** · day **6 / 28** · ends 2026-01-29 00:00:00 UTC, results final at that second",
		"replays them with `gno.land/p/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2`",
		"## Season 1 · if it ended now",
		"Players: 4 · at Copper or above: 4 · at Pearl or above: 3\n",
		"- Diamond (results of at least **5,200,000**): 1 players\n",
		"- Sapphire (results of at least **4,200,000**): 1 players\n",
		"| 1 | 5,300,000 | 1 | Diamond |\n| 2 | 4,500,000 | 1 | Sapphire |\n| 3 | 3,500,000 | 1 | Pearl |\n",
		"Players: 4\n",
		"Every badge is a value threshold: Copper 100,000 · ",
		"Sapphire 4,200,000 · Diamond 5,200,000.",
	} {
		uassert.True(t, strings.Contains(r, want), want+"\n----\n"+r)
	}
	uassert.False(t, strings.Contains(r, "Past seasons"), r)

	p := Render(alice.String())
	uassert.True(t, strings.Contains(p, "- Projected result: **300,000** · badge if the season ended now: **Bronze**"), p)
	uassert.True(t, strings.Contains(p, "**Bronze** · place **#4** of 4\n"), p) // dave, carol and bob are ahead
	uassert.True(t, strings.Contains(p, "No finished season yet."), p)
	uassert.True(t, strings.Contains(Render(dave.String()), "badge if the season ended now: **Diamond**"), Render(dave.String()))
	uassert.True(t, strings.Contains(Render(testutils.TestAddress("erin").String()), "no farm on chain"))
	// a path that is not an address is not echoed into the page
	bogus := Render("x [click](https://example.com)")
	uassert.Equal(t, "# Not found\n\nNo such page.\n", bogus)

	// Season 2: alice rolls over, the others have not come back.
	at(S + 29*D)
	testing.SetRealm(testing.NewUserRealm(alice))
	Collect(cross(cur), "")
	r = Render("")
	uassert.True(t, strings.Contains(r, "Season **2** · day **2 / 28**"), r)
	uassert.True(t, strings.Contains(r, "- [Season 1](:season/1) · final · players 4 · Diamond 1 · Sapphire 1\n"), r)
	uassert.True(t, strings.Contains(r, "## Season 2 · if it ended now\n\nPlayers: 1 · at Copper or above: 0"), r)
	p = Render(alice.String())
	uassert.True(t, strings.Contains(p, "| [1](:season/1) | Bronze | 300,000 | Bedroom |"), p)
	p = Render(carol.String())
	uassert.True(t, strings.Contains(p, "Ended. Final result: **3,500,000** · badge: **Pearl** · place **#3** of 4."), p)
	s := Render("season/1")
	uassert.True(t, strings.Contains(s, "2026-01-01 00:00:00 UTC – 2026-01-29 00:00:00 UTC\n\n**Final** since 2026-01-29 00:00:00 UTC."), s)
	uassert.True(t, strings.Contains(s, "| 1 | 5,300,000 | 1 | Diamond |"), s)
	s = Render("season/2")
	uassert.True(t, strings.Contains(s, "Running."), s)
	uassert.True(t, strings.Contains(Render("season/9"), "has not started yet"))
	uassert.True(t, strings.Contains(Render("season/x"), "No such season"))
}

func TestFormat(t *testing.T) {
	uassert.Equal(t, "0", fmtInt(0.4))
	uassert.Equal(t, "999", fmtInt(999))
	uassert.Equal(t, "1,000", fmtInt(999.5))
	uassert.Equal(t, "1,234,568", fmtInt(1234567.6))
	uassert.Equal(t, "-12,345", fmtInt(-12345))
	uassert.Equal(t, `"a\"b\\c\u000a"`, jsonStr("a\"b\\c\n"))
	uassert.Equal(t, "2026-01-01 00:00:01 UTC", fmtTime(S+1999))
}
