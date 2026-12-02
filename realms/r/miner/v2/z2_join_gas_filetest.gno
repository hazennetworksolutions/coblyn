// PKGPATH: gno.land/r/test/minerjoin
// Gas of a first Join (new farm record) on top of z1_start_filetest.gno: Join ≈ this minus z1.
package minerjoin

import (
	"testing"
	"time"

	miner "gno.land/r/g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06/coblyn/miner/v2"
)

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(address("g1jz6j9hj6rdf5ltl2kcrpa4jwtdh3w30z0yul06")))
	miner.Start(cross(cur), time.Now().UnixMilli())
	testing.SetRealm(testing.NewUserRealm(address("g190vqdjtlpcq27xslcveglfmr4ynfwg7gn8y53h")))
	println(miner.Join(cross(cur)))
}

// Output:
// {"v":3,"wallet":30,"pool":0,"last":1234567890000,"lastClaim":1234567890000,"seasonStart":1234567890000,"room":0,"rigs":[[1,null,null,null]],"cards":{"1":{"t":1,"oc":0}},"nextId":2,"watch":0,"mined":0,"value":0,"spentElec":0,"born":1234567890000,"season":1,"history":[],"offersBought":[]}

// Gas:
// 4517510
