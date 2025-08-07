INIT_START Runtime Version: python:3.13.v50	Runtime Version ARN: arn:aws:lambda:ap-southeast-1::runtime:83a0b29e480e14176225231a6e561282aa7732a24063ebab771b15e4c1a2c71c
START RequestId: 664d9405-aca2-4fda-89c8-756eb506af64 Version: $LATEST
[INFO]	2025-08-07T06:44:50.206Z	664d9405-aca2-4fda-89c8-756eb506af64	langdetect not available, using heuristic detection
[INFO]	2025-08-07T06:44:50.207Z	664d9405-aca2-4fda-89c8-756eb506af64	Selected model: sshleifer/distilbart-cnn-12-6 for language: en, content_type: general
[WARNING]	2025-08-07T06:44:50.207Z	664d9405-aca2-4fda-89c8-756eb506af64	Hugging Face transformers not available: No module named 'transformers'
[INFO]	2025-08-07T06:44:50.207Z	664d9405-aca2-4fda-89c8-756eb506af64	Falling back to rule-based title generation
[WARNING]	2025-08-07T06:44:50.207Z	664d9405-aca2-4fda-89c8-756eb506af64	Model generation failed, using fallback for content_type: general
[INFO]	2025-08-07T06:44:50.207Z	664d9405-aca2-4fda-89c8-756eb506af64	NLTK not available, using simple fallback
[INFO]	2025-08-07T06:44:50.207Z	664d9405-aca2-4fda-89c8-756eb506af64	Title generated in 0.00s: 'Urbanization, the process of population migration ...'
END RequestId: 664d9405-aca2-4fda-89c8-756eb506af64
REPORT RequestId: 664d9405-aca2-4fda-89c8-756eb506af64	Duration: 3.57 ms	Billed Duration: 4 ms	Memory Size: 512 MB	Max Memory Used: 36 MB	Init Duration: 93.53 ms	