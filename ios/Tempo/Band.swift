import CoreBluetooth
import Foundation

// All callbacks run on the main queue. No disk, network or HealthKit writes.
final class Band: NSObject, CBCentralManagerDelegate, CBPeripheralDelegate {
    private let services = [CBUUID(string: "4EEE1C00-4133-479B-8663-02C84BDC14BE"), CBUUID(string: "180D")]
    private let measurement = CBUUID(string: "2A37")
    private var radio: CBCentralManager?
    private var band: CBPeripheral?
    private var options = [CBService]()
    private var channel: CBCharacteristic?
    private var timeout: Timer?
    private var expiry: Timer?
    private var started: Date?
    private var retries = 0
    private var readings = PulseWindow()
    private var status = "Turn on Share heart rate in Google Health."
    private var selecting = false
    private var streaming = false
    private var background = false
    var choose: ((String, @escaping (Bool) -> Void) -> Void)?

    func start() {
        guard started == nil, !background else { return }
        started = Date()
        status = "Checking Bluetooth…"
        expiry = Timer.scheduledTimer(withTimeInterval: 10800, repeats: false) { [weak self] _ in
            self?.stop("Three-hour session ended.")
        }
        if let radio { centralManagerDidUpdateState(radio) }
        else { radio = CBCentralManager(delegate: self, queue: .main) }
    }

    func stop(_ reason: String = "Disconnected.") {
        timeout?.invalidate()
        expiry?.invalidate()
        started = nil
        status = reason
        retries = 0
        streaming = false
        selecting = false
        channel = nil
        options.removeAll()
        readings = PulseWindow()
        if radio?.isScanning == true { radio?.stopScan() }
        if let old = band {
            band = nil
            old.delegate = nil
            if radio?.state == .poweredOn { radio?.cancelPeripheralConnection(old) }
        }
    }

    func setBackground(_ hidden: Bool) {
        background = hidden
        if hidden && started != nil && (band == nil || selecting) {
            stop("Stay in Tempo while choosing your band.")
        }
        checkExpiry()
    }

    private func checkExpiry() {
        if let started, Date().timeIntervalSince(started) >= 10800 {
            stop("Three-hour session ended.")
        }
    }

    func snapshot() -> [String: Any] {
        checkExpiry()
        let now = Date()
        var result: [String: Any] = ["active":started != nil, "message":status,
            "count":readings.count, "background":readings.backgroundCount, "longest":readings.longest]
        if let median = readings.median { result["median"] = median }
        if streaming, let last = readings.last {
            if let value = readings.fresh(at: now) {
                result["bpm"] = value
                result["received"] = last.timeIntervalSince1970 * 1000
            } else { result["message"] = "Signal paused · waiting for a fresh reading" }
        }
        return result
    }

    private func deadline(_ reason: String) {
        timeout?.invalidate()
        timeout = Timer.scheduledTimer(withTimeInterval: 30, repeats: false) { [weak self] _ in
            self?.stop(reason)
        }
    }

    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        guard started != nil else { return }
        switch central.state {
        case .poweredOn:
            guard band == nil, !background else { return }
            status = "Looking for Fitbit Air…"
            deadline("Band not found. Restart Share heart rate and try again.")
            central.scanForPeripherals(withServices: nil)
        case .unknown, .resetting:
            deadline("Bluetooth unavailable. Try again.")
        case .restricted, .unauthorized:
            stop("Allow Bluetooth for Tempo in iPhone Settings.")
        default:
            stop("Turn Bluetooth on, then reconnect.")
        }
    }

    func centralManager(_ central: CBCentralManager, didDiscover peripheral: CBPeripheral,
                        advertisementData: [String: Any], rssi RSSI: NSNumber) {
        guard started != nil, !background, band == nil else { return }
        let name = (advertisementData[CBAdvertisementDataLocalNameKey] as? String) ?? peripheral.name ?? ""
        guard name.lowercased().contains("fitbit air") else { return }
        central.stopScan()
        band = peripheral
        selecting = true
        timeout?.invalidate()
        status = "Confirm your Fitbit Air."
        let session = started
        choose?(String(name.prefix(48))) { [weak self] yes in
            guard let self, self.started == session, self.selecting else { return }
            self.selecting = false
            guard yes, !self.background else { self.stop("Connection cancelled."); return }
            self.connect()
        }
    }

    private func connect() {
        guard let band, started != nil else { return }
        status = retries == 0 ? "Connecting…" : "Reconnecting…"
        deadline("No reading received. Restart Share heart rate and reconnect.")
        radio?.connect(band)
    }

    func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
        guard peripheral === band else { return }
        peripheral.delegate = self
        peripheral.discoverServices(services)
    }

    func centralManager(_ central: CBCentralManager, didFailToConnect peripheral: CBPeripheral, error: Error?) {
        if peripheral === band { stop("Could not connect. Close other heart rate viewers and try again.") }
    }

    func centralManager(_ central: CBCentralManager, didDisconnectPeripheral peripheral: CBPeripheral, error: Error?) {
        guard peripheral === band, started != nil else { return }
        streaming = false
        channel = nil
        options.removeAll()
        checkExpiry()
        guard started != nil else { return }
        if retries < 2 && central.state == .poweredOn {
            retries += 1
            connect()
        } else { stop("Band disconnected. Restart sharing and reconnect.") }
    }

    func peripheral(_ peripheral: CBPeripheral, didDiscoverServices error: Error?) {
        guard peripheral === band else { return }
        options = services.compactMap { id in peripheral.services?.first { $0.uuid == id } }
        tryNext(peripheral)
    }

    private func tryNext(_ peripheral: CBPeripheral) {
        channel = nil
        guard !options.isEmpty else { stop("No heart rate service. Restart sharing and try again."); return }
        peripheral.discoverCharacteristics([measurement], for: options.removeFirst())
    }

    func peripheral(_ peripheral: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
        guard peripheral === band else { return }
        guard let heart = service.characteristics?.first(where: {
            $0.uuid == measurement && $0.properties.contains(.notify)
        }) else { tryNext(peripheral); return }
        channel = heart
        peripheral.setNotifyValue(true, for: heart)
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateNotificationStateFor characteristic: CBCharacteristic, error: Error?) {
        guard peripheral === band, characteristic === channel else { return }
        if error != nil || !characteristic.isNotifying {
            streaming = false
            tryNext(peripheral)
        }
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateValueFor characteristic: CBCharacteristic, error: Error?) {
        checkExpiry()
        guard peripheral === band, characteristic === channel, error == nil,
              let data = characteristic.value, let value = Heart.decode(data) else { return }
        timeout?.invalidate()
        retries = 0
        streaming = true
        readings.append(value, at: Date(), background: background)
        status = "Live via iPhone Bluetooth"
    }
}
