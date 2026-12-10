/* books.js — the textbook chapters behind each flow, kept apart from the flow data.
   The flow files cite primary sources (RFCs, vendor docs, papers); this adds the book chapter
   where the idea is taught, so the library reads like a bibliography. Chapter titles were checked
   against the publishers' tables of contents. Loaded after the flows; app.js renders them
   under "Books" in each flow's References section. */
(function () {
  const DDIA = (ch, t) => ({ label: `Kleppmann, Designing Data-Intensive Applications (O'Reilly, 2017), ch. ${ch} "${t}"` });
  const X1 = (ch, t) => ({ label: `Xu, System Design Interview – An Insider's Guide, Vol. 1 (2020), ${ch ? 'ch. ' + ch + ' ' : ''}"${t}"` });
  const X2 = (ch, t) => ({ label: `Xu & Lam, System Design Interview – An Insider's Guide, Vol. 2 (2022), ch. ${ch} "${t}"` });
  const TAN = (sec, t) => ({ label: `Tanenbaum & Wetherall, Computer Networks, 5th ed. (Pearson, 2011), sec. ${sec} ${t}` });
  const EIP = t => ({ label: `Hohpe & Woolf, Enterprise Integration Patterns (Addison-Wesley, 2003): ${t}` });
  const SRE = t => ({ label: `Beyer et al., Site Reliability Engineering (O'Reilly, 2016): ${t}` });
  const B = {
    'notification-system': [X1(10, 'Design A Notification System')],
    'event-driven-pipeline': [DDIA(11, 'Stream Processing'), EIP('Publish-Subscribe Channel, Competing Consumers, Dead Letter Channel')],
    'webhook-delivery': [EIP('Guaranteed Delivery, Dead Letter Channel'), DDIA(8, 'The Trouble with Distributed Systems')],
    'job-scheduler': [DDIA(8, 'The Trouble with Distributed Systems (process pauses, fencing tokens)'), DDIA(9, 'Consistency and Consensus (leases, locks)')],
    'rate-limiter': [X1(4, 'Design A Rate Limiter')],
    'url-shortener': [X1(0, 'Design A URL Shortener')],
    'news-feed': [X1(11, 'Design A News Feed System'), DDIA(1, 'Reliable, Scalable, and Maintainable Applications (the Twitter home-timeline fan-out example)')],
    'chat-messaging': [X1(12, 'Design A Chat System')],
    'file-upload': [X1(15, 'Design Google Drive (block upload)')],
    'video-streaming': [X1(14, 'Design YouTube')],
    'search-autocomplete': [X1(13, 'Design A Search Autocomplete System')],
    'full-text-search': [DDIA(3, 'Storage and Retrieval (full-text search and fuzzy indexes)')],
    'ride-hailing': [X2(1, 'Proximity Service (geohash, quadtree)')],
    'cdn-delivery': [TAN('7.5.3', 'Content Delivery Networks')],
    'load-balancing': [SRE('ch. 19 Load Balancing at the Frontend, ch. 20 Load Balancing in the Datacenter')],
    'saga-order': [DDIA(9, 'Consistency and Consensus (atomic commit and 2PC, and why sagas avoid it)'), DDIA(12, 'The Future of Data Systems (end-to-end idempotence)')],
    'ticket-booking': [X2(7, 'Hotel Reservation System (overbooking, concurrency control)'), DDIA(7, 'Transactions (write skew, SELECT FOR UPDATE)')],
    'id-generation': [X1(7, 'Design A Unique ID Generator In Distributed Systems')],
    'leaderboard': [X2(10, 'Real-time Gaming Leaderboard')],
    'email-delivery': [X2(8, 'Distributed Email Service')],
    'nearby-places': [X2(1, 'Proximity Service')],
    'multi-region': [DDIA(5, 'Replication (multi-leader across datacenters)')],
    'web-crawler': [X1(9, 'Design A Web Crawler')],
    'stream-analytics': [DDIA(11, 'Stream Processing (windows, event time vs processing time)'), X2(6, 'Ad Click Event Aggregation')],
    'kv-store': [X1(0, 'Design A Key-value Store'), DDIA(5, 'Replication (leaderless, quorums)'), DDIA(6, 'Partitioning')],
    'dns-resolution': [TAN('7.1', 'DNS — The Domain Name System')],
    'tls-handshake': [TAN('6.5.5', 'TCP Connection Establishment'), TAN('8.9.3', 'SSL — The Secure Sockets Layer')],
    'url-to-page': [TAN('7.3', 'The World Wide Web'), TAN('7.1', 'DNS'), TAN('6.5', 'TCP')],
    'primary-replica': [DDIA(5, 'Replication (leaders and followers, replication lag)')],
    'db-failover': [DDIA(5, 'Replication (handling node outages, failover)'), DDIA(8, 'The Trouble with Distributed Systems (fencing)')],
    'multi-leader': [DDIA(5, 'Replication (multi-leader replication, conflict resolution)')],
    'consistent-hashing': [X1(5, 'Design Consistent Hashing'), DDIA(6, 'Partitioning')],
    'db-sharding': [DDIA(6, 'Partitioning (by key range, by hash, rebalancing, request routing)')],
    'storage-engines': [DDIA(3, 'Storage and Retrieval (B-trees, SSTables and LSM-trees)'), { label: 'Petrov, Database Internals (O\'Reilly, 2019), Part I "Storage Engines"' }],
    'mvcc-isolation': [DDIA(7, 'Transactions (snapshot isolation, write skew, serializability)')],
    'raft-consensus': [DDIA(9, 'Consistency and Consensus')],
    'caching-strategies': [X1(0, 'Scale From Zero To Millions Of Users (cache tier)')],
    'distributed-cache': [X1(5, 'Design Consistent Hashing')],
    'file-sync': [X1(15, 'Design Google Drive')],
    'nearby-friends': [X2(2, 'Nearby Friends')],
    'maps-routing': [X2(3, 'Google Maps')],
    'message-queue': [X2(4, 'Distributed Message Queue'), DDIA(11, 'Stream Processing (partitioned logs)')],
    'metrics-monitoring': [X2(5, 'Metrics Monitoring and Alerting System'), SRE('ch. 6 Monitoring Distributed Systems')],
    'ad-click-aggregation': [X2(6, 'Ad Click Event Aggregation')],
    'hotel-reservation': [X2(7, 'Hotel Reservation System')],
    'distributed-email': [X2(8, 'Distributed Email Service')],
    'object-storage': [X2(9, 'S3-like Object Storage')],
    'payment-checkout': [X2(11, 'Payment System')],
    'payment-reconciliation': [X2(11, 'Payment System')],
    'digital-wallet': [X2(12, 'Digital Wallet')],
    'stock-exchange': [X2(13, 'Stock Exchange')],
    'observability-pipeline': [SRE('ch. 6 Monitoring Distributed Systems')],
    'distributed-lock-fencing': [DDIA(8, 'The Trouble with Distributed Systems (process pauses; the leader and the lock; fencing tokens)')]
  };
  window.SD_BOOKS = B;
  for (const f of window.SD_FLOWS) if (B[f.id]) f.books = B[f.id];
})();
