# Listed tables take fixed peer ids

Players need to find each other without a server of our own. A listed table claims one of 16 well-known PeerJS
ids, and the list is made by asking each id who is there. We rejected electing one browser as a directory peer:
it needs heartbeats and re-election when that browser leaves. The cost is a hard limit of 16 listed tables and
a list that takes a few seconds to build.
