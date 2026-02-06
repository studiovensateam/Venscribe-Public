import asyncio
import websockets
import logging
import numpy as np
import json

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("TestClient")

async def test_connection():
    uri = "ws://127.0.0.1:8000/ws/transcribe"
    health_url = "http://127.0.0.1:8000/health"
    
    # Poll for health
    import requests
    import time
    
    logger.info("Waiting for backend to be ready...")
    for i in range(30): # Wait up to 60s (30 * 2)
        try:
            r = requests.get(health_url)
            if r.status_code == 200:
                logger.info("Backend is ONLINE!")
                break
        except:
            pass
        await asyncio.sleep(2)
    else:
        logger.error("Backend failed to come online.")
        return

    logger.info(f"Connecting to {uri}...")
    try:
        async with websockets.connect(uri) as websocket:
            logger.info("Connected!")
            
            # 1. Test Ping
            logger.info("Sending 'ping'...")
            await websocket.send(json.dumps({"text": "ping"}))
            response = await websocket.recv()
            logger.info(f"Ping Response: {response}")
            
            # 2. Test Audio streaming
            # Generate 3 seconds of silence/noise at 16kHz
            # 16000 * 3 samples
            duration = 3
            sample_rate = 16000
            t = np.linspace(0, duration, int(sample_rate * duration), False)
            # 400Hz sine wave (will likely transcribe to something like "Thank you" or nothing/hallucination depending on model)
            audio_data = 0.5 * np.sin(2 * np.pi * 440 * t) 
            # Convert to int16 bytes
            audio_bytes = (audio_data * 32767).astype(np.int16).tobytes()
            
            logger.info(f"Sending {len(audio_bytes)} bytes of audio data...")
            await websocket.send(audio_bytes)
            
            # 3. Force Transcribe
            logger.info("Sending force_transcribe...")
            await websocket.send(json.dumps({"text": "force_transcribe"}))
            
            # Wait for response
            response = await websocket.recv()
            logger.info(f"Transcription Response: {response}")
            
            data = json.loads(response)
            if "text" in data:
                 logger.info("TEST PASSED: Received valid transcription payload.")
            else:
                 logger.error("TEST FAILED: Invalid payload.")

    except Exception as e:
        logger.error(f"Connection failed: {e}")

if __name__ == "__main__":
    asyncio.run(test_connection())
