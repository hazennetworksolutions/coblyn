// PKGPATH: gno.land/r/test/rejectfuture
// Rejected: a move dated more than 2 minutes after block time (MaxAhead) aborts the whole Collect.
package rejectfuture

import (
	"strconv"
	"testing"
	"time"

	miner "gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2"
)

const admin = address("g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06")

var (
	alice = address("g1v9kxjcm9ta047h6lta047h6lta047h6l43dqc5")
	bob   = address("g1vfhkyh6lta047h6lta047h6lta047h6l03vdhu")
)

// open starts season 1 now and lets alice join; an hour then passes.
func open(cur realm) int64 {
	testing.SetRealm(testing.NewUserRealm(admin))
	miner.Start(cross(cur), time.Now().UnixMilli())
	testing.SetRealm(testing.NewUserRealm(alice))
	miner.Join(cross(cur))
	j := time.Now().UnixMilli()
	testing.SkipHeights(720)
	return j
}
func main(cur realm) {
	open(cur)
	testing.SetRealm(testing.NewUserRealm(alice))
	miner.Collect(cross(cur), strconv.FormatInt(time.Now().UnixMilli()+120001, 10)+"|r|")
}

// Error:
// log entry 0: timestamp is in the future
