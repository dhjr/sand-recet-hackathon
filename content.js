function getYouTubeVideoId() {
	const url = window.location.href;

	// Case: regular YouTube URL
	const standard = new URLSearchParams(window.location.search).get("v");
	if (standard) return standard;

	// Case: short link
	const matchShort = url.match(/youtu\.be\/([^?&]+)/);
	if (matchShort) return matchShort[1];

	// Case: embed URL
	const matchEmbed = url.match(/youtube\.com\/embed\/([^?&]+)/);
	if (matchEmbed) return matchEmbed[1];

	return null; // Not a YouTube video
}

async function handlePauseAndSendToServer() {
	const videoId = getYouTubeVideoId();
	if (!videoId) {
		console.error("❌ Could not extract YouTube video ID");
		return;
	}

	const video = document.querySelector("video");
	if (!video) return;

	video.pause();
	const pausedTime = video.currentTime.toFixed(2);

	try {
		const response = await fetch(
			`http://localhost:3000/api/transcript/${videoId}/${pausedTime}`
		);

		if (!response.ok) {
			throw new Error(`Server error: ${response.status}`);
		}

		const data = await response.json();
		console.log("Transcript data:", data);

		// Send to popup for display
		chrome.runtime.sendMessage({
			type: "transcriptData",
			data,
		});
	} catch (error) {
		console.error("❌ Failed to process transcript:", error);
	}
}
chrome.runtime.onMessage.addListener((msg) => {
	if (msg.action === "pause-and-fetch") {
		handlePauseAndSendToServer();
	}
});
