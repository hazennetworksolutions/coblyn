package miner

import (
	"testing"

	"gno.land/p/nt/uassert/v0"
)

// The smallest descending card id range, one below its start, aborts the
// whole Collect like any other descending range (found by tools/mutants.mjs).
func TestRangeOneBelowStartAborts(cur realm, t *testing.T) {
	open()
	j := S + D
	at(j)
	testing.SetRealm(testing.NewUserRealm(alice))
	Join(cross(cur))
	at(j + H)
	before := State(alice)
	testing.SetRealm(testing.NewUserRealm(alice))
	uassert.AbortsContains(t, cur, "a card id range must ascend", func() { Collect(cross(cur), line(j+5, "C|5-4")) })
	uassert.Equal(t, before, State(alice))
	// A one-id range v-v is fine.
	uassert.Equal(t, "5", intsJoin(parseLog(line(j+5, "C|5-5"), j, j+H)[0].ids))
}

// The rgb flag of a rig swap is 0 or 1; 2 aborts the whole Collect, as for a
// card purchase (found by tools/mutants.mjs).
func TestRigSwapRGBTwoAborts(cur realm, t *testing.T) {
	open()
	j := S + D
	at(j)
	testing.SetRealm(testing.NewUserRealm(alice))
	Join(cross(cur))
	at(j + H)
	testing.SetRealm(testing.NewUserRealm(alice))
	uassert.AbortsContains(t, cur, "rgb must be 0 or 1", func() { Collect(cross(cur), line(j+5, "w|0,1,2")) })
	testing.SetRealm(testing.NewUserRealm(alice))
	uassert.AbortsContains(t, cur, "rgb must be 0 or 1", func() { Collect(cross(cur), line(j+5, "b|1,2")) })
	uassert.Equal(t, 1, parseLog(line(j+5, "w|0,1,1"), j, j+H)[0].x[2])
}
