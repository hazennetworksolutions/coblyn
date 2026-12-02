package miner

import (
	"strconv"
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/p/nt/uassert/v0"

	eco "gno.land/p/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2"
)

// Tests of the badges (fixed thresholds, Sapphire and Diamond included:
// realm v2), the season ladder and the rollover's start cards.

const pearlV = 3300000.0

func addrN(i int) address { return testutils.TestAddress("p" + strconv.Itoa(i)) }

// wantBadges is an independent statement of the rule: each value gets the
// highest threshold it reaches; other values play no part.
func wantBadges(vals []float64) []string {
	out := make([]string, len(vals))
	for i, v := range vals {
		b := ""
		for _, x := range eco.Badges {
			if v >= x.Min {
				b = x.Name
			}
		}
		out[i] = b
	}
	return out
}

func count(bs []string, name string) int {
	c := 0
	for _, b := range bs {
		if b == name {
			c++
		}
	}
	return c
}

// badgeNow: the player's badge as PlayerSeason reports it.
func badgeNow(a address) string {
	return badgeName(eco.RankBadge(get(a).proj))
}

func TestRankRule(cur realm, t *testing.T) {
	spread := func(n int) []float64 {
		vals := make([]float64, n)
		for i := range vals {
			vals[i] = pearlV + float64(i)*60000 // up to 6.3M at n = 50
		}
		return vals
	}
	n120 := make([]float64, 120)
	for i := range n120 {
		n120[i] = 3200000 - float64(i)*1000 // Topaz and below
	}
	n120[10], n120[20], n120[30], n120[40] = 4e6, 4.5e6, 3.4e6, 9e6
	ties := []float64{5.2e6, 3.4e6, 4.2e6, 5.2e6, 4.2e6, 4.2e6}
	for len(ties) < 100 {
		ties = append(ties, 100000)
	}
	cases := []struct {
		name     string
		vals     []float64
		diamond  int
		sapphire int
	}{
		{"0 players", []float64{}, 0, 0},
		{"1 at Pearl", spread(1), 0, 0},
		{"1 below Pearl", []float64{3e6}, 0, 0},
		{"50 spread", spread(50), 18, 17},
		{"7 mixed", []float64{6e6, 5e6, 4e6, 3.4e6, 1e6, 0, pearlV}, 1, 1},
		{"120 mixed", n120, 1, 1},
		{"ties at the thresholds", ties, 2, 3},
	}
	for _, c := range cases {
		// players join season 1 one minute apart and end it with the
		// given values
		open()
		as := []address{}
		for i, v := range c.vals {
			a := addrN(i)
			at(S + H + int64(i)*60000)
			testing.SetRealm(testing.NewUserRealm(a))
			Join(cross(cur))
			setValue(a, v)
			as = append(as, a)
		}
		want := wantBadges(c.vals)
		uassert.Equal(t, c.diamond, count(want, "Diamond"), c.name)
		uassert.Equal(t, c.sapphire, count(want, "Sapphire"), c.name)
		check := func(when string) {
			for i, a := range as {
				uassert.Equal(t, want[i], badgeNow(a), c.name+" "+when+" player "+strconv.Itoa(i))
			}
			res := SeasonResult(1)
			uassert.True(t, strings.HasSuffix(res, `"diamondCutoff":5200000,"sapphireCutoff":4200000,"diamond":`+strconv.Itoa(c.diamond)+`,"sapphire":`+strconv.Itoa(c.sapphire)+`}`), c.name+" "+res)
		}
		check("running")
		at(S + 28*D)
		check("ended") // computed on read, nothing stored yet
		if len(as) > 0 {
			uassert.False(t, recOf(1).final, c.name)
			uassert.True(t, strings.Contains(PlayerSeason(as[0]), `"final":true,`), c.name)
		}
		// the first Join of season 2 (anyone's) stores the counts
		testing.SetRealm(testing.NewUserRealm(dave))
		Join(cross(cur))
		check("stored")
		if len(as) > 0 {
			uassert.True(t, recOf(1).final, c.name)
		}
	}
}

// Tied results get their threshold badge, however many tie (security review
// F1: in v1, a tie group bigger than the rank slots got none).
func TestRankTies(cur realm, t *testing.T) {
	open()
	vals := []float64{6e6, 6e6, 6000000.4, 4.5e6, 4.5e6, 4.4e6}
	for len(vals) < 100 {
		vals = append(vals, 200000)
	}
	for i, v := range vals {
		at(S + H + int64(i)*1000)
		testing.SetRealm(testing.NewUserRealm(addrN(i)))
		Join(cross(cur))
		setValue(addrN(i), v)
	}
	for i := 0; i < 3; i++ {
		uassert.Equal(t, "Diamond", badgeNow(addrN(i)), strconv.Itoa(i))
	}
	for i := 3; i < 6; i++ {
		uassert.Equal(t, "Sapphire", badgeNow(addrN(i)), strconv.Itoa(i))
	}
	uassert.Equal(t, `{"season":1,"ended":false,"players":100,"counted":100,"pearlPlus":6,"diamondCutoff":5200000,`+
		`"sapphireCutoff":4200000,"diamond":3,"sapphire":3}`, SeasonResult(1))
	// 40 clones join at the very top, tied: nobody else's badge changes
	for i := 100; i < 140; i++ {
		at(S + 2*H + int64(i)*1000)
		testing.SetRealm(testing.NewUserRealm(addrN(i)))
		Join(cross(cur))
		setValue(addrN(i), 9e6)
	}
	for i := 0; i < 3; i++ {
		uassert.Equal(t, "Diamond", badgeNow(addrN(i)), strconv.Itoa(i))
	}
	uassert.Equal(t, "Sapphire", badgeNow(addrN(5)))
	uassert.Equal(t, `{"season":1,"ended":false,"players":140,"counted":140,"pearlPlus":46,"diamondCutoff":5200000,`+
		`"sapphireCutoff":4200000,"diamond":43,"sapphire":3}`, SeasonResult(1))
}

// 1000 players: the counts walk the histogram down to the Sapphire
// threshold; the season record stores them at the first Collect after the
// end.
func TestRank1000(cur realm, t *testing.T) {
	open()
	at(S + H)
	testing.SetRealm(testing.NewUserRealm(alice))
	Join(cross(cur))
	setValue(alice, 9e6)
	// 999 more results, written to the ladder directly (Joins would only
	// slow the test down; the ladder is all the counts read)
	r := rec(1)
	for i := 0; i < 999; i++ {
		r.ladder.Add(int64(pearlV) + int64(i)*1000) // 3.3M .. 4.298M: 99 reach Sapphire
	}
	want := `{"season":1,"ended":false,"players":1000,"counted":1000,"pearlPlus":1000,"diamondCutoff":5200000,` +
		`"sapphireCutoff":4200000,"diamond":1,"sapphire":99}`
	uassert.Equal(t, want, SeasonResult(1))
	uassert.Equal(t, "Diamond", badgeNow(alice))
	at(S + 28*D + H)
	testing.SetRealm(testing.NewUserRealm(alice))
	Collect(cross(cur), "")
	uassert.True(t, recOf(1).final)
	uassert.Equal(t, strings.Replace(want, `"ended":false`, `"ended":true`, 1), SeasonResult(1))
	st := farm(alice)
	uassert.Equal(t, "Diamond", st.History[0].Badge)
	// later changes to the ladder (none can happen through the realm) no
	// longer move the stored counts
	r.ladder.Add(1e9)
	uassert.True(t, strings.Contains(SeasonResult(1), `"diamond":1,`), SeasonResult(1))
}

// The rollover gives the final badge and its start cards: Diamond 4+4,
// Sapphire 4+3, Pearl 4+2 (no cap at Pearl any more).
func TestRolloverStartCards(cur realm, t *testing.T) {
	open()
	vals := []float64{6e6, 5e6, 4.5e6, 4e6} // Diamond, Sapphire, Sapphire, Pearl
	for len(vals) < 50 {
		vals = append(vals, 300000) // Bronze
	}
	for i, v := range vals {
		at(S + H + int64(i)*1000)
		testing.SetRealm(testing.NewUserRealm(addrN(i)))
		Join(cross(cur))
		setValue(addrN(i), v)
	}
	at(S + 29*D)
	for i, w := range []struct {
		badge string
		cards []int
		place string // ahead, tied among the 50
	}{{"Diamond", []int{4, 4}, "0,1"}, {"Sapphire", []int{4, 3}, "1,1"}, {"Sapphire", []int{4, 3}, "2,1"}, {"Pearl", []int{4, 2}, "3,1"}, {"Bronze", []int{2}, "4,46"}} {
		a := addrN(i)
		ah, ti, _ := strings.Cut(w.place, ",")
		uassert.Equal(t, `{"season":1,"projection":`+i64(int64(vals[i]))+`,"badge":"`+w.badge+`","final":true,"players":50,"ahead":`+ah+`,"tied":`+ti+`}`, PlayerSeason(a))
		testing.SetRealm(testing.NewUserRealm(a))
		Collect(cross(cur), "")
		st := farm(a)
		uassert.Equal(t, w.badge, st.History[0].Badge)
		uassert.Equal(t, vals[i], st.History[0].Value)
		uassert.Equal(t, len(w.cards), len(st.Cards))
		for k, ty := range w.cards {
			uassert.Equal(t, ty, st.Cards[k+1].T)
			uassert.Equal(t, k+1, st.Rigs[0][k])
		}
		uassert.Equal(t, len(w.cards)+1, st.NextID)
		uassert.Equal(t, 1, len(st.Rigs))
		uassert.Equal(t, 4, len(st.Rigs[0]))
		uassert.True(t, strings.Contains(Render(a.String()), "| [1](:season/1) | "+w.badge+" | "), Render(a.String()))
	}
	// season 1's ladder did not change through the rollovers
	uassert.Equal(t, `{"season":1,"ended":true,"players":50,"counted":50,"pearlPlus":4,"diamondCutoff":5200000,`+
		`"sapphireCutoff":4200000,"diamond":1,"sapphire":2}`, SeasonResult(1))
	uassert.True(t, strings.HasPrefix(SeasonResult(2), `{"season":2,"ended":false,"players":5,`), SeasonResult(2))
}

// The ladder follows each projection: up, down, across Copper and Pearl,
// through setValue and through real Collects.
func TestLadderFollowsProjection(cur realm, t *testing.T) {
	open()
	at(S + H)
	testing.SetRealm(testing.NewUserRealm(alice))
	Join(cross(cur))
	l := &rec(1).ladder
	uassert.Equal(t, 1, l.Players)
	uassert.Equal(t, 0, l.Counted)
	setValue(alice, 100000)
	uassert.Equal(t, 1, l.Counted)
	uassert.Equal(t, 0, l.PearlPlus)
	setValue(alice, 4e6)
	uassert.Equal(t, 1, l.PearlPlus)
	uassert.True(t, strings.HasSuffix(SeasonResult(1), `"diamond":0,"sapphire":0}`), SeasonResult(1))
	setValue(alice, 5e6)
	uassert.True(t, strings.HasSuffix(SeasonResult(1), `"pearlPlus":1,"diamondCutoff":5200000,"sapphireCutoff":4200000,"diamond":0,"sapphire":1}`), SeasonResult(1))
	setValue(alice, 2e6)
	uassert.Equal(t, 1, l.Counted)
	uassert.Equal(t, 0, l.PearlPlus)
	uassert.True(t, strings.HasSuffix(SeasonResult(1), `"diamond":0,"sapphire":0}`), SeasonResult(1))
	setValue(alice, 5)
	uassert.Equal(t, 0, l.Counted)
	uassert.Equal(t, 1, l.Players)

	// a real Collect moves the projection with the farm
	testing.SetRealm(testing.NewUserRealm(bob))
	Join(cross(cur))
	p0 := get(bob).proj
	at(S + 2*D)
	testing.SetRealm(testing.NewUserRealm(bob))
	Collect(cross(cur), line(S+2*D-1000, "b|1,0"))
	uassert.True(t, get(bob).proj > p0, "a second card raises the projection")
	uassert.Equal(t, projOf(farm(bob)), get(bob).proj)
	uassert.Equal(t, 2, l.Players)
}

// Accounts that only join, or play a little, change nobody's badge
// (review H1, F2: in v1 they could create rank slots).
func TestSlotsIgnoreEmptyAccounts(cur realm, t *testing.T) {
	for _, empties := range []int{0, 48, 98} {
		open()
		at(S + H)
		testing.SetRealm(testing.NewUserRealm(alice))
		Join(cross(cur))
		setValue(alice, 5.3e6)
		testing.SetRealm(testing.NewUserRealm(bob))
		Join(cross(cur))
		setValue(bob, 4.5e6)
		for i := 0; i < empties; i++ {
			at(S + 2*H + int64(i)*1000)
			testing.SetRealm(testing.NewUserRealm(addrN(i)))
			Join(cross(cur))
			if i%2 == 1 {
				setValue(addrN(i), 99999) // played a little, below Copper
			}
		}
		uassert.Equal(t, `{"season":1,"ended":false,"players":`+strconv.Itoa(2+empties)+`,"counted":2,"pearlPlus":2,`+
			`"diamondCutoff":5200000,"sapphireCutoff":4200000,"diamond":1,"sapphire":1}`, SeasonResult(1))
		uassert.Equal(t, "Diamond", badgeNow(alice))
		uassert.Equal(t, "Sapphire", badgeNow(bob))
		if empties > 0 {
			uassert.Equal(t, "", badgeNow(addrN(0)))
			uassert.Equal(t, "", badgeNow(addrN(1)))
		}
	}
}

func TestSeasonResultRange(cur realm, t *testing.T) {
	open()
	at(S + 40*D) // season 2
	uassert.PanicsContains(t, cur, "no such season", func() { SeasonResult(0) })
	uassert.Equal(t, `{"season":1,"ended":true,"players":0,"counted":0,"pearlPlus":0,"diamondCutoff":5200000,"sapphireCutoff":4200000,`+
		`"diamond":0,"sapphire":0}`, SeasonResult(1))
	uassert.True(t, strings.HasPrefix(SeasonResult(3), `{"season":3,"ended":false,"players":0,`), SeasonResult(3))
	uassert.True(t, strings.HasPrefix(SeasonResult(1<<40), `{"season":1099511627776,"ended":false,`), SeasonResult(1<<40))
	uassert.True(t, recOf(3) == nil)
	reset()
	uassert.True(t, strings.Contains(SeasonResult(1), `"ended":false`), SeasonResult(1)) // not started
}
