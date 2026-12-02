from dotenv import load_dotenv

# Ensure .env is loaded even if a service module is imported directly in tests
load_dotenv()