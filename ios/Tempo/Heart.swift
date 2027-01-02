import Foundation

// Keep this decoder independent of CoreBluetooth for fixture tests.
enum Heart {
    static func decode(_ data: Data) -> Int? {
        let bytes = Array(data)
        guard bytes.count >= 2 else { return nil }
        let f = bytes[0]
        guard f & 0xe0 == 0, f & 6 != 4 else { return nil }
        let wide = f & 1 != 0
        let size = (wide ? 3 : 2) + (f & 8 != 0 ? 2 : 0)
        let extra = bytes.count - size
        if f & 16 != 0 {
            guard extra >= 2, extra % 2 == 0 else { return nil }
        } else if extra != 0 { return nil }
        let value = Int(bytes[1]) + (wide ? Int(bytes[2]) * 256 : 0)
        return value > 0 ? value : nil
    }
}

struct PulseWindow {
    private(set) var bpm: Int?
    private(set) var last: Date?
    private(set) var count = 0
    private(set) var backgroundCount = 0
    private(set) var longest: TimeInterval = 0
    private var gaps = [TimeInterval]()

    mutating func append(_ value: Int, at now: Date, background: Bool) {
        if let previous = last {
            let gap = now.timeIntervalSince(previous)
            if gap >= 0 {
                longest = max(longest, gap)
                gaps.append(gap)
                if gaps.count > 59 { gaps.removeFirst() }
            }
        }
        count += 1
        if background { backgroundCount += 1 }
        bpm = value
        last = now
    }

    var median: Double? {
        let sorted = gaps.sorted(), n = sorted.count
        guard n > 0 else { return nil }
        return (sorted[n/2] + sorted[(n-1)/2]) / 2
    }
    func fresh(at now: Date) -> Int? {
        guard let last, (0..<5).contains(now.timeIntervalSince(last)) else { return nil }
        return bpm
    }
}
