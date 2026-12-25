import SwiftUI
import WidgetKit

// Numbers written by the app (src/lib/widgets.ts) into the shared App Group.
struct Summary: Decodable {
  var role: String?
  var at: String?
  var unread: Int?
  var mine: Int?
  var tasks: Int?
  var active: Int?
  var missing: Int?
  var accepted: Int?
}

struct SummaryEntry: TimelineEntry {
  let date: Date
  let summary: Summary?
}

private func readSummary() -> Summary? {
  guard let defaults = UserDefaults(suiteName: "group.com.studylim.app"),
        let raw = defaults.string(forKey: "summary"),
        let data = raw.data(using: .utf8) else { return nil }
  return try? JSONDecoder().decode(Summary.self, from: data)
}

struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> SummaryEntry {
    SummaryEntry(date: Date(), summary: Summary(role: "staff", at: nil, unread: 3, mine: 1, tasks: 2, active: nil, missing: nil, accepted: nil))
  }
  func getSnapshot(in context: Context, completion: @escaping (SummaryEntry) -> Void) {
    completion(SummaryEntry(date: Date(), summary: readSummary()))
  }
  func getTimeline(in context: Context, completion: @escaping (Timeline<SummaryEntry>) -> Void) {
    let entry = SummaryEntry(date: Date(), summary: readSummary())
    let next = Calendar.current.date(byAdding: .minute, value: 30, to: Date()) ?? Date().addingTimeInterval(1800)
    completion(Timeline(entries: [entry], policy: .after(next)))
  }
}

struct StatView: View {
  let value: Int
  let label: String
  let url: String
  var body: some View {
    Link(destination: URL(string: url)!) {
      VStack(spacing: 2) {
        Text("\(value)")
          .font(.system(size: 28, weight: .bold, design: .rounded))
          .foregroundColor(value > 0 ? Color(red: 0.99, green: 0.79, blue: 0.08) : .white)
        Text(label)
          .font(.system(size: 11, weight: .medium))
          .foregroundColor(.white.opacity(0.9))
          .lineLimit(1)
          .minimumScaleFactor(0.7)
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .background(Color.white.opacity(0.13))
      .cornerRadius(12)
    }
  }
}

struct StudyLimWidgetView: View {
  var entry: Provider.Entry
  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text("StudyLim")
        .font(.system(size: 13, weight: .bold))
        .foregroundColor(.white)
      if let s = entry.summary, s.role == "staff" {
        HStack(spacing: 6) {
          StatView(value: s.unread ?? 0, label: "مستنية رد", url: "studylim:///?tab=unread")
          StatView(value: s.mine ?? 0, label: "محادثاتي", url: "studylim:///?tab=mine")
          StatView(value: s.tasks ?? 0, label: "متابعات", url: "studylim:///tasks")
        }
      } else if let s = entry.summary, s.role == "agent" {
        HStack(spacing: 6) {
          StatView(value: s.active ?? 0, label: "طلبات شغالة", url: "studylim:///students")
          StatView(value: s.missing ?? 0, label: "مستندات ناقصة", url: "studylim:///")
          StatView(value: s.accepted ?? 0, label: "قبول", url: "studylim:///")
        }
      } else {
        Spacer()
        Text("افتح التطبيق وسجّل دخول")
          .font(.system(size: 13))
          .foregroundColor(.white)
        Spacer()
      }
    }
    .padding(2)
    .containerBackground(for: .widget) {
      Color(red: 0.0, green: 0.43, blue: 0.48)
    }
  }
}

struct StudyLimWidget: Widget {
  let kind: String = "StudyLimWidget"
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: Provider()) { entry in
      StudyLimWidgetView(entry: entry)
    }
    .configurationDisplayName("StudyLim")
    .description("المحادثات المستنية ومتابعات النهارده")
    .supportedFamilies([.systemSmall, .systemMedium])
  }
}
