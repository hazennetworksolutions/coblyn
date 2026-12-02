package miner

// Regression tests for the findings of the independent review of
// 2026-11-16 (H1, H2, M1, M2, M4 and the Low ones fixed in the realm).

import (
	"strings"
	"testing"

	"gno.land/p/nt/uassert/v0"
)

// H2: a stale line (dated at or before the last Collect, e.g. a device
// clock behind block time) or an out-of-order line is skipped and reported;
// the Collect still succeeds and collects at block time.
func TestStaleLogSkipped(cur realm, t *testing.T) {
	open()
	j := S + H
	at(j)
	testing.SetRealm(testing.NewUserRealm(alice))
	Join(cross(cur))
	t1 := S + 5*H
	at(t1)
	testing.SetRealm(testing.NewUserRealm(alice))
	Collect(cross(cur), "")
	d := joined(j)
	d.Claim(t1)

	// the review's case: first line 1 s before the last Collect
	t2 := t1 + 2*H
	at(t2)
	testing.SetRealm(testing.NewUserRealm(alice))
	out := Collect(cross(cur), line(t1-1000, "u|")+"\n"+line(t1, "s|1")+"\n"+line(t1+H, "s|99"))
	uassert.True(t, strings.HasPrefix(out,
		`{"applied":0,"skipped":[{"i":0,"err":"Before the last Collect"},{"i":1,"err":"Before the last Collect"},`+
			`{"i":2,"err":"No such card"}],`), out)
	d.SellCard(99, t1+H)
	d.Claim(t2)
	uassert.Equal(t, d.JSON(), State(alice))
	uassert.Equal(t, t2, get(alice).lastCollect)

	// out of order: a line earlier than the last replayed one is skipped,
	// later lines compare with the last replayed one
	t3 := t2 + 3*H
	at(t3)
	testing.SetRealm(testing.NewUserRealm(alice))
	out = Collect(cross(cur), line(t2+2*H, "s|99")+"\n"+line(t2+H, "s|1")+"\n"+line(t2+2*H, "s|1"))
	uassert.True(t, strings.HasPrefix(out,
		`{"applied":1,"skipped":[{"i":0,"err":"No such card"},{"i":1,"err":"Out of order"}],`), out)
	d.SellCard(99, t2+2*H)
	d.SellCard(1, t2+2*H)
	d.Claim(t3)
	uassert.Equal(t, d.JSON(), State(alice))

	// a malformed log still aborts the whole Collect
	at(t3 + H)
	testing.SetRealm(testing.NewUserRealm(alice))
	uassert.AbortsContains(t, cur, "log entry 1: unknown op", func() {
		Collect(cross(cur), line(t3-H, "r|")+"\n"+line(t3+1, "x|"))
	})
	uassert.Equal(t, t3, get(alice).lastCollect)
}

// M4: lines dated more than MaxBackdate (72 h) before block time are
// skipped; a line exactly 72 h old is replayed.
func TestTooOldSkipped(cur realm, t *testing.T) {
	open()
	j := S + H
	at(j)
	testing.SetRealm(testing.NewUserRealm(alice))
	Join(cross(cur))
	now := j + 5*D
	at(now)
	testing.SetRealm(testing.NewUserRealm(alice))
	out := Collect(cross(cur), line(now-MaxBackdate-1, "s|1")+"\n"+line(now-MaxBackdate, "s|1"))
	uassert.True(t, strings.HasPrefix(out, `{"applied":1,"skipped":[{"i":0,"err":"Too old"}],`), out)
	d := joined(j)
	_, err := d.SellCard(1, now-MaxBackdate)
	uassert.NoError(t, err)
	d.Claim(now)
	uassert.Equal(t, d.JSON(), State(alice))
}

// M1 (review R1): a junk line dated at the start of the next season does
// not backdate the entry into it: the farm enters at block time and mines
// nothing for the time away, exactly like an honest player.
func TestNoBackdatedSeasonEntry(cur realm, t *testing.T) {
	open()
	at(S + H)
	testing.SetRealm(testing.NewUserRealm(alice))
	Join(cross(cur))
	testing.SetRealm(testing.NewUserRealm(bob))
	Join(cross(cur))
	now := S + 28*D + 2*D // season 2, day 3
	at(now)
	testing.SetRealm(testing.NewUserRealm(bob))
	Collect(cross(cur), "")
	testing.SetRealm(testing.NewUserRealm(alice))
	out := Collect(cross(cur), line(S+28*D+1, "s|99"))
	uassert.True(t, strings.HasPrefix(out, `{"applied":0,"skipped":[{"i":0,"err":"After your season ended"}],`), out)
	pa, pb := farm(alice), farm(bob)
	uassert.Equal(t, 2, pa.Season)
	uassert.Equal(t, now, pa.Last)
	uassert.Equal(t, now, pa.LastClaim)
	uassert.Equal(t, 0.0, pa.Mined)
	uassert.Equal(t, pb.JSON(), pa.JSON())
	uassert.Equal(t, get(bob).proj, get(alice).proj)
}

// M1 (review R3): a player away since season 1 cannot play the ended
// season 2 after the fact: lines dated in it are skipped, the farm goes
// from season 1 straight to the current season 3.
func TestNoRetroSeason(cur realm, t *testing.T) {
	open()
	at(S + H)
	testing.SetRealm(testing.NewUserRealm(dave))
	Join(cross(cur))
	at(S + 56*D + D) // season 3, day 2
	testing.SetRealm(testing.NewUserRealm(dave))
	out := Collect(cross(cur), line(S+56*D-H, "s|1"))
	uassert.True(t, strings.HasPrefix(out, `{"applied":0,"skipped":[{"i":0,"err":"After your season ended"}],`), out)
	st := farm(dave)
	uassert.Equal(t, 3, st.Season)
	uassert.Equal(t, 1, len(st.History))
	uassert.Equal(t, 1, st.History[0].Season)
	uassert.True(t, recOf(2) == nil)
	uassert.Equal(t, 1, recOf(3).ladder.Players)
}

// M1 (review R2), strict end: once the season has ended, nothing changes
// it. A line dated inside season 1 that reaches the chain after its end is
// skipped (it is not replayed on the old farm any more, and it is not
// applied to the new season's start cards either).
func TestEndedSeasonUntouchable(cur realm, t *testing.T) {
	open()
	j := S + H
	at(j)
	testing.SetRealm(testing.NewUserRealm(carol))
	Join(cross(cur))
	proj := get(carol).proj
	now := S + 29*D
	at(now)
	testing.SetRealm(testing.NewUserRealm(carol))
	out := Collect(cross(cur), line(S+28*D-H, "s|1")+"\n"+line(S+28*D+H, "s|1"))
	uassert.True(t, strings.HasPrefix(out,
		`{"applied":0,"skipped":[{"i":0,"err":"Season ended"},{"i":1,"err":"After your season ended"}],`), out)
	d := rolled(joined(j), 2, now)
	d.Claim(now)
	uassert.Equal(t, d.JSON(), State(carol))
	st := farm(carol)
	uassert.Equal(t, 2, st.Season)
	uassert.True(t, st.Cards[1] != nil, "the start card of season 2 is still there")
	uassert.Equal(t, float64(proj), st.History[0].Value) // the result as projected at the Join
}

// M2: Halt is admin only and one way; afterwards Join and Collect stop,
// while the queries and Render keep working, and every projection stays
// its player's result.
func TestHalt(cur realm, t *testing.T) {
	open()
	at(S + H)
	testing.SetRealm(testing.NewUserRealm(alice))
	Join(cross(cur))
	setValue(alice, 5e6)
	before := State(alice)

	testing.SetRealm(testing.NewUserRealm(alice))
	uassert.AbortsContains(t, cur, "admin only", func() { Halt(cross(cur), "x") })
	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.AbortsContains(t, cur, "reason: 1 to 200 bytes", func() { Halt(cross(cur), "") })
	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.AbortsContains(t, cur, "reason: 1 to 200 bytes", func() { Halt(cross(cur), strings.Repeat("a", 201)) })
	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.AbortsContains(t, cur, "one line", func() { Halt(cross(cur), "a\nb") })
	uassert.False(t, halted)

	reason := `Replay bug, see "v2"`
	testing.SetRealm(testing.NewUserRealm(admin))
	Halt(cross(cur), reason)
	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.AbortsContains(t, cur, "already halted", func() { Halt(cross(cur), "again") })

	at(S + 2*H)
	testing.SetRealm(testing.NewUserRealm(alice))
	uassert.AbortsContains(t, cur, "Halted: "+reason, func() { Collect(cross(cur), "") })
	testing.SetRealm(testing.NewUserRealm(bob))
	uassert.AbortsContains(t, cur, "Halted: "+reason, func() { Join(cross(cur)) })
	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.AbortsContains(t, cur, "Halted: "+reason, func() { Start(cross(cur), S+100*D) })
	uassert.Equal(t, before, State(alice))
	uassert.True(t, strings.HasSuffix(Season(), `,"halted":true,"haltReason":"Replay bug, see \"v2\"","successor":""}`), Season())
	for _, path := range []string{"", "season/1", alice.String()} {
		r := Render(path)
		uassert.True(t, strings.Contains(r, "> **Halted:** "+reason+"\n"), r)
		uassert.True(t, strings.Contains(r, "Join and Collect are closed for good."), r)
	}

	// the season still ends: alice's projection is her final Sapphire
	// result (5M), computed on read (no Collect can store the counts now)
	at(S + 28*D)
	uassert.Equal(t, `{"season":1,"projection":5000000,"badge":"Sapphire","final":true,"players":1,"ahead":0,"tied":1}`, PlayerSeason(alice))
	uassert.True(t, strings.HasPrefix(SeasonResult(1), `{"season":1,"ended":true,"players":1,"counted":1,"pearlPlus":1,"diamondCutoff":5200000,`), SeasonResult(1))
	uassert.False(t, recOf(1).final)
	uassert.True(t, strings.Contains(Render(alice.String()), "Final result: **5,000,000** · badge: **Sapphire**"), Render(alice.String()))
}

// M2: SetSuccessor is admin only, takes a realm path, shows in Season() and
// Render, and can be corrected or cleared.
func TestSuccessor(cur realm, t *testing.T) {
	open()
	at(S + H)
	next := "gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2"
	testing.SetRealm(testing.NewUserRealm(bob))
	uassert.AbortsContains(t, cur, "admin only", func() { SetSuccessor(cross(cur), next) })
	for _, bad := range []string{"gno.land/p/x/miner", "https://example.com", "gno.land/r/x/Miner", "gno.land/r/x](javascript:x)",
		"gno.land/r/" + strings.Repeat("a", 120)} {
		testing.SetRealm(testing.NewUserRealm(admin))
		uassert.AbortsContains(t, cur, "successor:", func() { SetSuccessor(cross(cur), bad) }, bad)
	}
	uassert.Equal(t, "", successor)
	testing.SetRealm(testing.NewUserRealm(admin))
	SetSuccessor(cross(cur), next)
	uassert.True(t, strings.HasSuffix(Season(), `,"halted":false,"haltReason":"","successor":"`+next+`"}`), Season())
	link := "> **Next version:** the game continues at [" + next + "](/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2)."
	for _, path := range []string{"", "season/1", alice.String()} {
		r := Render(path)
		uassert.True(t, strings.Contains(r, link), r)
		uassert.False(t, strings.Contains(r, "Halted"), r)
	}
	// the game goes on until a Halt
	testing.SetRealm(testing.NewUserRealm(alice))
	Join(cross(cur))
	testing.SetRealm(testing.NewUserRealm(admin))
	SetSuccessor(cross(cur), "")
	uassert.True(t, strings.HasSuffix(Season(), tail), Season())
	uassert.False(t, strings.Contains(Render(""), "Next version"))
}

// M2: the admin role moves in two steps; only the proposed address can
// accept it, and the old admin loses it.
func TestAdminTransfer(cur realm, t *testing.T) {
	open()
	at(S + H)
	testing.SetRealm(testing.NewUserRealm(alice))
	uassert.AbortsContains(t, cur, "admin only", func() { ProposeAdmin(cross(cur), alice) })
	testing.SetRealm(testing.NewUserRealm(alice))
	uassert.AbortsContains(t, cur, "not the proposed admin", func() { AcceptAdmin(cross(cur)) })
	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.AbortsContains(t, cur, "invalid address", func() { ProposeAdmin(cross(cur), address("g1nope")) })

	testing.SetRealm(testing.NewUserRealm(firstAdmin))
	ProposeAdmin(cross(cur), alice)
	uassert.True(t, admin == firstAdmin) // nothing changes before AcceptAdmin
	testing.SetRealm(testing.NewUserRealm(bob))
	uassert.AbortsContains(t, cur, "not the proposed admin", func() { AcceptAdmin(cross(cur)) })
	testing.SetRealm(testing.NewUserRealm(alice))
	AcceptAdmin(cross(cur))
	uassert.True(t, admin == alice)
	uassert.True(t, pendingAdmin == "")

	testing.SetRealm(testing.NewUserRealm(firstAdmin))
	uassert.AbortsContains(t, cur, "admin only", func() { SetSuccessor(cross(cur), "gno.land/r/x/y") })
	testing.SetRealm(testing.NewUserRealm(firstAdmin))
	uassert.AbortsContains(t, cur, "admin only", func() { Halt(cross(cur), "x") })
	testing.SetRealm(testing.NewUserRealm(alice))
	uassert.AbortsContains(t, cur, "not the proposed admin", func() { AcceptAdmin(cross(cur)) }) // used up
	testing.SetRealm(testing.NewUserRealm(alice))
	SetSuccessor(cross(cur), "gno.land/r/x/y")
	uassert.Equal(t, "gno.land/r/x/y", successor)
}

// Low (review R6): Start refuses a start time in the past.
func TestStartNotInPast(cur realm, t *testing.T) {
	reset()
	at(S + 10*D)
	testing.SetRealm(testing.NewUserRealm(admin))
	uassert.AbortsContains(t, cur, "start time is in the past", func() { Start(cross(cur), S) })
	uassert.Equal(t, int64(0), start)
	testing.SetRealm(testing.NewUserRealm(admin))
	Start(cross(cur), S+10*D) // now is fine
	uassert.Equal(t, 1, seasonAt(now()))
}
