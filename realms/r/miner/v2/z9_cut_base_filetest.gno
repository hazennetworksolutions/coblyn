// PKGPATH: gno.land/r/test/minercut
// Baseline for z9_cut_gas_filetest.gno: a season ladder with 1000 results (all at or above
// Pearl, all different: the longest walk, ceil(5%·1000)+1 = 51 histogram entries), built in a
// season record like the realm's and stored.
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
	println("players", r.ladder.Players, "counted", r.ladder.Counted, "pearlPlus", r.ladder.PearlPlus)
}

// Output:
// players 1000 counted 1000 pearlPlus 1000

// Gas:
// 520869577
