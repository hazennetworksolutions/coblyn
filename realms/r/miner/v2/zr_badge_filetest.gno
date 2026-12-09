// PKGPATH: gno.land/r/test/rejectbadge
// Rejected: badge thresholds are values of the economy package; no realm can change them.
package rejectbadge

import (
	eco "gno.land/p/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2"
)

func main(cur realm) {
	eco.Badges[eco.DiamondIdx].Min = 1
}

// Error:
// cannot directly modify readonly tainted object (use a method or crossing function): (const (ref(gno.land/p/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2) package{})).Badges[(const (ref(gno.land/p/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2) package{})).DiamondIdx].Min
