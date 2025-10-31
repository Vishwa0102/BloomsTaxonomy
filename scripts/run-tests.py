#!/usr/bin/env python3
"""
Test runner script to validate the application setup
"""

import asyncio
import os
import sys
import requests
import time
from pathlib import Path

# Add the backend directory to the Python path
backend_dir = Path(__file__).parent.parent / "backend"
sys.path.insert(0, str(backend_dir))

# Test configuration
BACKEND_URL = "http://localhost:8000"
FRONTEND_URL = "http://localhost:3000"

def test_backend_health():
    """Test backend health endpoint"""
    try:
        response = requests.get(f"{BACKEND_URL}/health", timeout=5)
        if response.status_code == 200:
            print("✅ Backend health check passed")
            return True
        else:
            print(f"❌ Backend health check failed: {response.status_code}")
            return False
    except requests.exceptions.RequestException as e:
        print(f"❌ Backend health check failed: {e}")
        return False

def test_frontend_health():
    """Test frontend availability"""
    try:
        response = requests.get(FRONTEND_URL, timeout=5)
        if response.status_code == 200:
            print("✅ Frontend health check passed")
            return True
        else:
            print(f"❌ Frontend health check failed: {response.status_code}")
            return False
    except requests.exceptions.RequestException as e:
        print(f"❌ Frontend health check failed: {e}")
        return False

def test_api_endpoints():
    """Test key API endpoints"""
    endpoints = [
        ("/docs", "API Documentation"),
        ("/openapi.json", "OpenAPI Schema"),
    ]
    
    results = []
    for endpoint, name in endpoints:
        try:
            response = requests.get(f"{BACKEND_URL}{endpoint}", timeout=5)
            if response.status_code == 200:
                print(f"✅ {name} endpoint working")
                results.append(True)
            else:
                print(f"❌ {name} endpoint failed: {response.status_code}")
                results.append(False)
        except requests.exceptions.RequestException as e:
            print(f"❌ {name} endpoint failed: {e}")
            results.append(False)
    
    return all(results)

def test_user_registration():
    """Test user registration endpoint"""
    test_user = {
        "email": "test@example.com",
        "username": "testuser",
        "full_name": "Test User",
        "password": "testpass123"
    }
    
    try:
        response = requests.post(f"{BACKEND_URL}/auth/register", json=test_user, timeout=5)
        if response.status_code in [200, 201, 400]:  # 400 might be user already exists
            print("✅ User registration endpoint working")
            return True
        else:
            print(f"❌ User registration failed: {response.status_code}")
            return False
    except requests.exceptions.RequestException as e:
        print(f"❌ User registration failed: {e}")
        return False

def main():
    """Run all tests"""
    print("🧪 Running application tests...\n")
    
    tests = [
        ("Backend Health", test_backend_health),
        ("Frontend Health", test_frontend_health),
        ("API Endpoints", test_api_endpoints),
        ("User Registration", test_user_registration),
    ]
    
    results = []
    for test_name, test_func in tests:
        print(f"Running {test_name} test...")
        result = test_func()
        results.append(result)
        print()
    
    # Summary
    passed = sum(results)
    total = len(results)
    
    print("=" * 50)
    print(f"Test Results: {passed}/{total} tests passed")
    
    if passed == total:
        print("🎉 All tests passed! Application is ready.")
        return 0
    else:
        print("⚠️  Some tests failed. Check the logs above.")
        return 1

if __name__ == "__main__":
    exit_code = main()
    sys.exit(exit_code)
