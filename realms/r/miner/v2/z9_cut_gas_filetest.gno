// PKGPATH: gno.land/r/test/minercut
// Gas of storing the badge counts of an ended season with 1000 results, as the first Join or
// Collect after the season end does (season.gno finalCuts: walk from the top down to the Sapphire threshold, store the counts):
// this file minus z9_cut_base_filetest.gno. The realm itself cannot be filled with 1000 results
// of at least Pearl in a filetest (each takes a farm played for weeks), so this runs the same
// eco.Ladder code on a record of the same shape in a test realm. The rest of that Collect is
// the rollover measured by z8_farm_rollover_gas_filetest.gno.
package minercut

import (
	eco "gno.land/p/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2"
)

// seasonRec has the shape of the realm's season record.
type seasonRec struct {
	ladder eco.Ladder
	final  bool
	cuts   eco.Cuts
}

var r = &seasonRec{}

func main(cur realm) {
	for i := 0; i < 1000; i++ {
		r.ladder.Add(3300000 + int64(i)*1000)
	}
	r.cuts = r.ladder.Cuts()
	r.final = true
	println("players", r.ladder.Players, "counted", r.ladder.Counted, "pearlPlus", r.ladder.PearlPlus)
	println("cuts", r.cuts.Diamond, r.cuts.Sapphire, r.cuts.NDiamond, r.cuts.NSapphire)
}

// Output:
// players 1000 counted 1000 pearlPlus 1000
// cuts 5200000 4200000 0 100

// Gas:
// 534455099
