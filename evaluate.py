import json
from agents import search_runbooks
cases=[
 ("x509 certificate expired during tls handshake","KB-102"),
 ("certificate has expired and ssl connection failed","KB-102"),
 ("database connection pool exhausted timeout","KB-101"),
 ("too many database connections pool timeout","KB-101"),
 ("disk full no space left on device","KB-103"),
 ("filesystem write failed because disk space is exhausted","KB-103"),
 ("connection refused upstream dependency unavailable","KB-104"),
 ("upstream service connection refused","KB-104"),
]
results=[]
for text,expected in cases:
 r=search_runbooks.invoke({"error_log":text})
 results.append({"query":text,"expected":expected,"actual":r["match"]["id"] if r["match"] else None,"score":r["score"]})
print(json.dumps({"correct":sum(x["actual"]==x["expected"] for x in results),"total":len(results),"cases":results},indent=2))

