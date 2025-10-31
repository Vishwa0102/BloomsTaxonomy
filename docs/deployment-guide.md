# Deployment Guide

This guide covers deploying the Bloom's Taxonomy Q&A Generator to various cloud platforms.

## Prerequisites

- Docker and Docker Compose installed
- Cloud provider account (AWS, GCP, or Azure)
- Domain name (optional but recommended)
- SSL certificate (for production)

## Local Development Setup

### Using Docker Compose

1. Clone the repository:
```bash
git clone <repository-url>
cd BloomTaxonomy
```

2. Create environment file:
```bash
cp backend/.env.example backend/.env
# Edit backend/.env with your configuration
```

3. Start development environment:
```bash
docker-compose -f docker-compose.dev.yml up -d
```

4. Access the application:
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Documentation: http://localhost:8000/docs

### Manual Setup

#### Backend Setup
```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

#### Frontend Setup
```bash
cd frontend
npm install
npm start
```

## Production Deployment

### AWS Deployment

#### Option 1: AWS ECS with Fargate

1. **Build and push Docker images:**
```bash
# Build images
docker build -t bloom-backend ./backend
docker build -t bloom-frontend ./frontend

# Tag for ECR
docker tag bloom-backend:latest <account-id>.dkr.ecr.<region>.amazonaws.com/bloom-backend:latest
docker tag bloom-frontend:latest <account-id>.dkr.ecr.<region>.amazonaws.com/bloom-frontend:latest

# Push to ECR
aws ecr get-login-password --region <region> | docker login --username AWS --password-stdin <account-id>.dkr.ecr.<region>.amazonaws.com
docker push <account-id>.dkr.ecr.<region>.amazonaws.com/bloom-backend:latest
docker push <account-id>.dkr.ecr.<region>.amazonaws.com/bloom-frontend:latest
```

2. **Create ECS Task Definitions:**
```json
{
  "family": "bloom-backend",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "1024",
  "memory": "2048",
  "executionRoleArn": "arn:aws:iam::<account-id>:role/ecsTaskExecutionRole",
  "containerDefinitions": [
    {
      "name": "bloom-backend",
      "image": "<account-id>.dkr.ecr.<region>.amazonaws.com/bloom-backend:latest",
      "portMappings": [
        {
          "containerPort": 8000,
          "protocol": "tcp"
        }
      ],
      "environment": [
        {
          "name": "MONGODB_URL",
          "value": "mongodb+srv://<username>:<password>@<cluster>.mongodb.net/bloom_taxonomy"
        }
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/bloom-backend",
          "awslogs-region": "<region>",
          "awslogs-stream-prefix": "ecs"
        }
      }
    }
  ]
}
```

3. **Create ECS Service:**
```bash
aws ecs create-service \
  --cluster bloom-cluster \
  --service-name bloom-backend-service \
  --task-definition bloom-backend \
  --desired-count 2 \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[subnet-12345,subnet-67890],securityGroups=[sg-12345],assignPublicIp=ENABLED}"
```

#### Option 2: AWS EC2 with Docker Compose

1. **Launch EC2 instance:**
```bash
# Launch Ubuntu 20.04 LTS instance
# Install Docker and Docker Compose
sudo apt update
sudo apt install docker.io docker-compose -y
sudo usermod -aG docker ubuntu
```

2. **Deploy application:**
```bash
git clone <repository-url>
cd BloomTaxonomy
cp backend/.env.example backend/.env
# Edit environment variables
docker-compose up -d
```

3. **Setup reverse proxy (Nginx):**
```nginx
server {
    listen 80;
    server_name your-domain.com;
    
    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
    
    location /api/ {
        proxy_pass http://localhost:8000/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

### Google Cloud Platform (GCP) Deployment

#### Using Google Cloud Run

1. **Build and push to Container Registry:**
```bash
# Configure gcloud
gcloud auth configure-docker

# Build and push backend
docker build -t gcr.io/<project-id>/bloom-backend ./backend
docker push gcr.io/<project-id>/bloom-backend

# Build and push frontend
docker build -t gcr.io/<project-id>/bloom-frontend ./frontend
docker push gcr.io/<project-id>/bloom-frontend
```

2. **Deploy to Cloud Run:**
```bash
# Deploy backend
gcloud run deploy bloom-backend \
  --image gcr.io/<project-id>/bloom-backend \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars MONGODB_URL="mongodb+srv://..."

# Deploy frontend
gcloud run deploy bloom-frontend \
  --image gcr.io/<project-id>/bloom-frontend \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated
```

#### Using Google Kubernetes Engine (GKE)

1. **Create GKE cluster:**
```bash
gcloud container clusters create bloom-cluster \
  --zone us-central1-a \
  --num-nodes 3 \
  --enable-autoscaling \
  --min-nodes 1 \
  --max-nodes 5
```

2. **Deploy using Kubernetes manifests:**
```yaml
# backend-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: bloom-backend
spec:
  replicas: 3
  selector:
    matchLabels:
      app: bloom-backend
  template:
    metadata:
      labels:
        app: bloom-backend
    spec:
      containers:
      - name: bloom-backend
        image: gcr.io/<project-id>/bloom-backend
        ports:
        - containerPort: 8000
        env:
        - name: MONGODB_URL
          value: "mongodb+srv://..."
---
apiVersion: v1
kind: Service
metadata:
  name: bloom-backend-service
spec:
  selector:
    app: bloom-backend
  ports:
  - port: 80
    targetPort: 8000
  type: LoadBalancer
```

### Azure Deployment

#### Using Azure Container Instances

1. **Create resource group:**
```bash
az group create --name bloom-rg --location eastus
```

2. **Deploy containers:**
```bash
# Deploy backend
az container create \
  --resource-group bloom-rg \
  --name bloom-backend \
  --image <registry>/bloom-backend:latest \
  --dns-name-label bloom-backend \
  --ports 8000 \
  --environment-variables MONGODB_URL="mongodb+srv://..."

# Deploy frontend
az container create \
  --resource-group bloom-rg \
  --name bloom-frontend \
  --image <registry>/bloom-frontend:latest \
  --dns-name-label bloom-frontend \
  --ports 80
```

## Database Setup

### MongoDB Atlas (Recommended)

1. Create MongoDB Atlas account
2. Create new cluster
3. Configure network access and database user
4. Get connection string and update environment variables

### Self-hosted MongoDB

```bash
# Using Docker
docker run -d \
  --name mongodb \
  -p 27017:27017 \
  -e MONGO_INITDB_ROOT_USERNAME=admin \
  -e MONGO_INITDB_ROOT_PASSWORD=password \
  -v mongodb_data:/data/db \
  mongo:7.0
```

## Environment Variables

### Production Environment Variables

```bash
# Backend (.env)
MONGODB_URL=mongodb+srv://username:password@cluster.mongodb.net/bloom_taxonomy
DATABASE_NAME=bloom_taxonomy
JWT_SECRET_KEY=your-super-secret-production-key
JWT_ALGORITHM=HS256
JWT_ACCESS_TOKEN_EXPIRE_MINUTES=30
SIM_HIGH=0.78
SIM_LOW=0.4
MAX_FILE_SIZE_MB=10
UPLOAD_DIR=uploads
RATE_LIMIT_ENABLED=true
ENVIRONMENT=production
```

## SSL/TLS Setup

### Using Let's Encrypt with Certbot

```bash
# Install certbot
sudo apt install certbot python3-certbot-nginx

# Obtain certificate
sudo certbot --nginx -d your-domain.com

# Auto-renewal
sudo crontab -e
# Add: 0 12 * * * /usr/bin/certbot renew --quiet
```

### Using AWS Certificate Manager

1. Request certificate in ACM
2. Validate domain ownership
3. Attach to Application Load Balancer

## Monitoring and Logging

### Application Monitoring

1. **Health Checks:**
```bash
# Backend health check
curl http://your-domain.com/api/health

# Frontend health check
curl http://your-domain.com/
```

2. **Log Aggregation:**
```bash
# View Docker logs
docker-compose logs -f backend
docker-compose logs -f frontend
```

3. **Metrics Collection:**
- Use Prometheus for metrics collection
- Grafana for visualization
- AlertManager for alerts

### Database Monitoring

1. **MongoDB Atlas:** Built-in monitoring
2. **Self-hosted:** Use MongoDB Compass or mongostat

## Backup Strategy

### Database Backup

```bash
# MongoDB backup
mongodump --uri="mongodb+srv://..." --out=backup/$(date +%Y%m%d)

# Restore
mongorestore --uri="mongodb+srv://..." backup/20231201/
```

### File Storage Backup

```bash
# Backup uploaded files
tar -czf uploads-backup-$(date +%Y%m%d).tar.gz uploads/

# Sync to cloud storage
aws s3 sync uploads/ s3://your-bucket/uploads/
```

## Security Considerations

1. **Environment Variables:** Use secret management services
2. **Network Security:** Configure security groups/firewalls
3. **Database Security:** Enable authentication and encryption
4. **Application Security:** Keep dependencies updated
5. **Monitoring:** Set up security alerts and logging

## Scaling Considerations

1. **Horizontal Scaling:** Multiple backend instances behind load balancer
2. **Database Scaling:** MongoDB sharding or read replicas
3. **File Storage:** Use cloud storage (S3, GCS, Azure Blob)
4. **Caching:** Redis for session storage and caching
5. **CDN:** CloudFront, CloudFlare for static assets

## Troubleshooting

### Common Issues

1. **Database Connection:**
```bash
# Test MongoDB connection
python -c "from pymongo import MongoClient; print(MongoClient('your-connection-string').admin.command('ping'))"
```

2. **Memory Issues:**
```bash
# Increase container memory limits
docker run --memory=4g your-image
```

3. **Model Loading:**
```bash
# Pre-download models
python -c "from transformers import T5ForConditionalGeneration; T5ForConditionalGeneration.from_pretrained('google/flan-t5-base')"
```

### Performance Optimization

1. **Model Caching:** Cache loaded models in memory
2. **Database Indexing:** Ensure proper indexes are created
3. **Connection Pooling:** Configure appropriate pool sizes
4. **Async Processing:** Use background tasks for heavy operations
