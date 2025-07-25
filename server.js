import express from "express";
import cors from "cors";
import { Innertube } from "youtubei.js";
import { parseStringPromise } from "xml2js";

const app = express();
app.use(cors());

// Initialize YouTube instance with retry logic
let youtube;
const MAX_RETRIES = 3;
let retryCount = 0;

const initializeYouTube = async () => {
	try {
		youtube = await Innertube.create();
		console.log("✅ YouTube instance initialized");
	} catch (err) {
		if (retryCount < MAX_RETRIES) {
			retryCount++;
			console.warn(`Retrying initialization (${retryCount}/${MAX_RETRIES})...`);
			setTimeout(initializeYouTube, 2000);
		} else {
			console.error("❌ Permanent initialization failure:", err);
		}
	}
};

initializeYouTube();

app.get("/api/transcript/:videoId/:pausedTime", async (req, res) => {
	const { videoId, pausedTime } = req.params;

	// Validate parameters
	if (!videoId || isNaN(parseFloat(pausedTime))) {
		return res.status(400).json({ error: "Invalid parameters" });
	}

	try {
		// Get video info
		const info = await youtube.getInfo(videoId);
		const tracks = info.captions?.caption_tracks || [];

		if (tracks.length === 0) {
			return res.status(404).json({ error: "No captions available" });
		}

		// Find suitable caption track (English first)
		const track =
			tracks.find((t) => t.language_code.startsWith("en")) || tracks[0];

		// Fetch and parse XML
		const response = await fetch(track.base_url);
		const rawXML = await response.text();
		const parsed = await parseStringPromise(rawXML);

		// Process transcript segments
		const segments = Array.isArray(parsed.transcript.text)
			? parsed.transcript.text
			: [parsed.transcript.text];

		const transcript = segments.map((t) => ({
			start: parseFloat(t.$.start),
			duration: parseFloat(t.$.dur),
			text: t._.replace(/\n/g, " ").trim(),
		}));

		// Filter by paused time
		const filtered = transcript.filter(
			(entry) => entry.start <= parseFloat(pausedTime)
		);

		res.json({
			videoId,
			pausedTime,
			transcript: filtered,
		});
	} catch (err) {
		console.error("❌ Error fetching transcript:", err);
		res.status(500).json({
			error: "Transcript fetch failed",
			details: err.message,
		});
	}
});

app.listen(3000, () =>
	console.log("🚀 Server running at http://localhost:3000")
);
