import Foundation

precondition(Heart.decode(Data([1,84,0])) == 84)
precondition(Heart.decode(Data([1,101,0])) == 101)
precondition(Heart.decode(Data([0,77])) == 77)
precondition(Heart.decode(Data([4,99])) == nil)
precondition(Heart.decode(Data([16,83])) == nil)
precondition(Heart.decode(Data([1,99])) == nil)
let start = Date()
var window = PulseWindow()
for n in 0..<60 {
    window.append(82, at:start.addingTimeInterval(Double(n)), background:n > 9)
}
precondition(window.count == 60 && window.backgroundCount == 50)
precondition(window.median == 1 && window.longest == 1)
precondition(window.fresh(at:start.addingTimeInterval(60)) == 82)
precondition(window.fresh(at:start.addingTimeInterval(64)) == nil)
print("Tempo packet and background counter fixtures passed.")
