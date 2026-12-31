package com.example.foxwetter;

import java.io.InputStream;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TimeZone;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.xml.parsers.SAXParserFactory;
import org.xml.sax.Attributes;
import org.xml.sax.InputSource;
import org.xml.sax.helpers.DefaultHandler;

/** Liest die Warnungen von MeteoAlarm und sucht die heraus, die für einen Ort gelten. */
class EuropeWarn {
    static class Item {
        String event, severity, area;
        long onset, expires;
    }

    private static final Map<String, String> FEED = map(
        "AD andorra AT austria BE belgium BA bosnia-herzegovina BG bulgaria HR croatia CY cyprus CZ czechia DK denmark EE estonia " +
        "FI finland FR france GR greece HU hungary IS iceland IE ireland IL israel IT italy LV latvia LT lithuania LU luxembourg " +
        "MT malta MD moldova ME montenegro NL netherlands MK republic-of-north-macedonia NO norway PL poland PT portugal RO romania " +
        "RS serbia SK slovakia SI slovenia ES spain SE sweden CH switzerland UA ukraine GB united-kingdom", " ");
    private static final Map<String, String> NAME = map(
        "wind=Sturm=snowice=Schnee und Glätte=thunderstorm=Gewitter=thunderstorms=Gewitter=fog=Nebel=hightemperature=Hitze=lowtemperature=Kälte=" +
        "coastalevent=Gefahr an der Küste=forestfire=Waldbrandgefahr=avalanches=Lawinen=avalanche=Lawinen=rain=Starkregen=" +
        "flooding=Hochwasser=flood=Hochwasser=rainflood=Regen und Hochwasser", "=");
    private static final Pattern TITLE = Pattern.compile("^\\s*(yellow|orange|red)\\s+(.+?)\\s+warning", Pattern.CASE_INSENSITIVE);
    private static final Pattern EMMA = Pattern.compile("EMMA_ID:([A-Z0-9]+)");

    private static Map<String, String> map(String s, String sep) {
        String[] a = s.split(sep);
        Map<String, String> m = new HashMap<>();
        for (int i = 0; i + 1 < a.length; i += 2) m.put(a[i], a[i + 1]);
        return m;
    }

    static String url(String cc) {
        String f = FEED.get(cc);
        return f == null ? null : "https://feeds.meteoalarm.org/feeds/meteoalarm-legacy-atom-" + f;
    }

    static List<Item> read(InputStream in, String cc, String codes, double lat, double lon, long now) throws Exception {
        Set<String> want = new HashSet<>(Arrays.asList((codes == null ? "" : codes).split(",")));
        want.remove("");
        SAXParserFactory f = SAXParserFactory.newInstance();
        f.setNamespaceAware(true);
        Handler h = new Handler(cc, want, lat, lon, now);
        f.newSAXParser().parse(new InputSource(in), h);
        List<Item> l = new ArrayList<>(h.found.values());
        Collections.sort(l, (a, b) -> rank(b.severity) != rank(a.severity) ? rank(b.severity) - rank(a.severity) : Long.compare(a.onset, b.onset));
        return l;
    }

    private static int rank(String s) {
        return "extreme".equals(s) ? 3 : "severe".equals(s) ? 2 : 1;
    }

    static class Handler extends DefaultHandler {
        final Map<String, Item> found = new HashMap<>();
        private final String cc;
        private final Set<String> want;
        private final double lat, lon;
        private final long now;
        private final StringBuilder t = new StringBuilder();
        private boolean entry, hit;
        private String title, area, status, type, onset, effective, expires;

        Handler(String cc, Set<String> want, double lat, double lon, long now) {
            this.cc = cc; this.want = want; this.lat = lat; this.lon = lon; this.now = now;
        }

        @Override
        public void startElement(String u, String n, String q, Attributes a) {
            t.setLength(0);
            if (n.equals("entry")) {
                entry = true;
                hit = "AD".equals(cc); // Andorra ist eine einzige Region
                title = area = status = type = onset = effective = expires = "";
            } else if (entry && n.equals("link") && a.getValue("href") != null) {
                Matcher m = EMMA.matcher(a.getValue("href"));
                while (m.find()) hit |= want.contains(m.group(1));
            }
        }

        @Override
        public void characters(char[] c, int s, int l) {
            if (entry) t.append(c, s, l);
        }

        @Override
        public void endElement(String u, String n, String q) {
            if (!entry) return;
            String v = t.toString().trim();
            t.setLength(0);
            switch (n) {
                case "title": title = v; break;
                case "areaDesc": area = v; break;
                case "status": status = v; break;
                case "message_type": case "msgType": type = v; break;
                case "onset": onset = v; break;
                case "effective": effective = v; break;
                case "expires": expires = v; break;
                case "value": hit |= want.contains(v); break;
                case "polygon": hit = hit || inside(v, lat, lon); break;
                case "entry": entry = false; if (hit) add(); break;
                default:
            }
        }

        private void add() {
            Matcher m = TITLE.matcher(title);
            if (!m.find()) return; // Grün heißt: keine Warnung
            if (!status.isEmpty() && !status.equalsIgnoreCase("Actual")) return;
            if (type.equalsIgnoreCase("Cancel")) return;
            Item i = new Item();
            String key = m.group(2).toLowerCase(Locale.ROOT).replaceAll("[^a-z]", ""), color = m.group(1).toLowerCase(Locale.ROOT);
            i.event = NAME.containsKey(key) ? NAME.get(key) : "Wetter (" + m.group(2) + ")";
            i.severity = color.equals("red") ? "extreme" : color.equals("orange") ? "severe" : "moderate";
            i.area = area;
            i.expires = time(expires, now + 6 * 3600000L);
            i.onset = time(onset.isEmpty() ? effective : onset, now);
            if (i.expires <= now) return;
            // Gleiche Warnung in mehreren Sprachen oder Teilflächen nur einmal zeigen
            found.put(i.event + i.severity + i.onset, i);
        }
    }

    static boolean inside(String polygon, double lat, double lon) {
        String[] p = polygon.trim().split("\\s+");
        boolean in = false;
        double pa = 0, po = 0;
        try {
            String[] last = p[p.length - 1].split(",");
            pa = Double.parseDouble(last[0]); po = Double.parseDouble(last[1]);
            for (String s : p) {
                String[] c = s.split(",");
                double a = Double.parseDouble(c[0]), o = Double.parseDouble(c[1]);
                if ((a > lat) != (pa > lat) && lon < (po - o) * (lat - a) / (pa - a) + o) in = !in;
                pa = a; po = o;
            }
        } catch (RuntimeException e) {
            return false;
        }
        return in;
    }

    /** ISO-Zeit mit Zeitzone, z. B. 2026-12-30T23:00:00+01:00 oder ...Z */
    static long time(String iso, long def) {
        try {
            String s = iso.trim().replaceAll("\\.\\d+", "").replace("Z", "+00:00");
            if (s.length() == 19) s += "+00:00";
            s = s.substring(0, 22) + s.substring(23);
            SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ssZ", Locale.US);
            f.setTimeZone(TimeZone.getTimeZone("UTC"));
            return f.parse(s).getTime();
        } catch (Exception e) {
            return def;
        }
    }
}
