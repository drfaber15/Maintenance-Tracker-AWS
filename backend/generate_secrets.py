#!/usr/bin/env python3
"""
Generate secure secret keys for production deployment.
Run this script to generate new SECRET_KEY and JWT_SECRET_KEY values.
"""

import secrets
import string

def generate_secret_key(length=50):
    """Generate a secure random secret key."""
    alphabet = string.ascii_letters + string.digits + string.punctuation
    return ''.join(secrets.choice(alphabet) for _ in range(length))

if __name__ == '__main__':
    print("=" * 70)
    print("Secure Secret Key Generator")
    print("=" * 70)
    print()
    print("Use these keys for your production .env file:")
    print()
    print(f"SECRET_KEY={generate_secret_key()}")
    print(f"JWT_SECRET_KEY={generate_secret_key()}")
    print()
    print("=" * 70)
    print("IMPORTANT: Never commit these keys to version control!")
    print("=" * 70)
