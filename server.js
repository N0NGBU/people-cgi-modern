const express = require('express');
const sqlite3 = require('sqlite3');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this';

// 미들웨어
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// SQLite 데이터베이스 초기화
const db = new sqlite3.Database('people_game.db');

// 데이터베이스 테이블 생성
db.serialize(() => {
  // 플레이어 테이블
  db.run(`CREATE TABLE IF NOT EXISTS players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    gender INTEGER NOT NULL, -- 0: 남성, 1: 여성
    age INTEGER DEFAULT 0,
    money INTEGER DEFAULT 5,
    job TEXT DEFAULT '무직',
    job_level INTEGER DEFAULT 0,
    job_start_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    face_state INTEGER DEFAULT 2, -- 0: 아픔, 1: 우울, 2: 보통, 3: 좋음, 4: 행복, 5: 사랑
    virtues TEXT, -- JSON 형태로 8가지 매력도 저장
    lovers TEXT DEFAULT '[]', -- JSON 형태로 연인 목록
    items TEXT DEFAULT '[]', -- JSON 형태로 소지품
    pet TEXT DEFAULT '{}', -- JSON 형태로 애완동물 정보
    children TEXT DEFAULT '[]', -- JSON 형태로 자녀 목록
    married_to INTEGER, -- 결혼 상대 ID
    pregnant INTEGER DEFAULT 0, -- 임신 여부
    pregnant_time DATETIME, -- 임신 시간
    last_cheer DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_love_check DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_action DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // 게임 로그 테이블
  db.run(`CREATE TABLE IF NOT EXISTS game_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER,
    action TEXT,
    message TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (player_id) REFERENCES players (id)
  )`);

  // 뉴스 테이블
  db.run(`CREATE TABLE IF NOT EXISTS news (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    message TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // 직업 데이터 테이블
  db.run(`CREATE TABLE IF NOT EXISTS jobs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    salary INTEGER NOT NULL,
    promotion_rate REAL NOT NULL,
    max_level INTEGER NOT NULL,
    gender_requirement INTEGER DEFAULT 2 -- 0: 남성만, 1: 여성만, 2: 모두
  )`);

  // 아이템 데이터 테이블
  db.run(`CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    price INTEGER NOT NULL,
    image TEXT,
    category TEXT NOT NULL,
    description TEXT,
    gender_requirement INTEGER DEFAULT 2
  )`);

  // 데이트 장소 테이블
  db.run(`CREATE TABLE IF NOT EXISTS date_places (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    requirements TEXT,
    description TEXT
  )`);

  // 선물 테이블
  db.run(`CREATE TABLE IF NOT EXISTS gifts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT
  )`);

  // 자녀 이름 테이블
  db.run(`CREATE TABLE IF NOT EXISTS child_names (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL
  )`);
});

// 게임 로직 클래스
class GameLogic {
  constructor() {
    this.virtues = ['상냥함', '용기', '용모', '지성', '재력', '건강', '정력', '성실'];
    this.faceStates = ['아픕니다', '우울합니다', '보통입니다', '기분이 좋습니다', '행복합니다', '사랑을 하고 있습니다'];
    this.faceEmojis = ['😷', '😢', '😐', '😊', '😄', '😍'];
    this.jobLevels = ['신입', '말단', '중견', '유명', '거물', '카리스마'];
    
    // 초기 데이터 삽입
    this.initializeGameData();
  }

  // 게임 데이터 초기화
  initializeGameData() {
    // 직업 데이터 삽입
    const jobs = [
      { name: '샐러리맨', salary: 10, promotion_rate: 2, max_level: 3, gender_requirement: 0 },
      { name: 'OL', salary: 10, promotion_rate: 2, max_level: 3, gender_requirement: 1 },
      { name: '변호사', salary: 12, promotion_rate: 0.8, max_level: 6, gender_requirement: 2 },
      { name: '의사', salary: 12, promotion_rate: 0.8, max_level: 6, gender_requirement: 2 },
      { name: '프로그래머', salary: 8, promotion_rate: 2, max_level: 4, gender_requirement: 2 },
      { name: '교사', salary: 10, promotion_rate: 2, max_level: 3, gender_requirement: 2 },
      { name: '요리사', salary: 8, promotion_rate: 1, max_level: 7, gender_requirement: 2 },
      { name: '배우', salary: 8, promotion_rate: 0.6, max_level: 10, gender_requirement: 2 },
      { name: '가수', salary: 8, promotion_rate: 0.6, max_level: 10, gender_requirement: 2 },
      { name: '스포츠선수', salary: 8, promotion_rate: 0.6, max_level: 10, gender_requirement: 2 }
    ];

    jobs.forEach(job => {
      db.run(`INSERT OR IGNORE INTO jobs (name, salary, promotion_rate, max_level, gender_requirement) 
              VALUES (?, ?, ?, ?, ?)`, 
             [job.name, job.salary, job.promotion_rate, job.max_level, job.gender_requirement]);
    });

    // 아이템 데이터 삽입
    const items = [
      { name: '선물', price: 5, category: 'A', description: '선물용' },
      { name: '신용카드', price: 10, category: 'C', description: '메일용' },
      { name: '휴대폰', price: 10, category: 'C', description: '메일용' },
      { name: '고양이', price: 25, category: 'E', description: '애완동물' },
      { name: '강아지', price: 30, category: 'E', description: '애완동물' },
      { name: '애완동물 먹이', price: 2, category: 'F', description: '애완동물 먹이' },
      { name: '사랑의 묘약', price: 30, category: 'L', description: '사랑의 묘약' },
      { name: '지갑', price: 15, category: 'S', description: '데이트용' },
      { name: '화장품', price: 15, category: 'S', description: '데이트용' },
      { name: '결혼반지', price: 60, category: 'W', description: '결혼용' },
      { name: '집', price: 200, category: 'Y', description: '출산용' }
    ];

    items.forEach(item => {
      db.run(`INSERT OR IGNORE INTO items (name, price, category, description) 
              VALUES (?, ?, ?, ?)`, 
             [item.name, item.price, item.category, item.description]);
    });

    // 데이트 장소 데이터 삽입
    const datePlaces = [
      '영화관', '카페', '공원', '쇼핑몰', '레스토랑', '놀이공원', '해변', '산', '박물관', '콘서트장'
    ];

    datePlaces.forEach(place => {
      db.run(`INSERT OR IGNORE INTO date_places (name) VALUES (?)`, [place]);
    });

    // 선물 데이터 삽입
    const gifts = [
      '곰인형', '초콜릿', '꽃다발', '편지', '케이크', '목걸이', '시계', '책', '음악CD', '사진'
    ];

    gifts.forEach(gift => {
      db.run(`INSERT OR IGNORE INTO gifts (name) VALUES (?)`, [gift]);
    });

    // 자녀 이름 데이터 삽입
    const childNames = [
      '민수', '지영', '현우', '서연', '준호', '미영', '성민', '예진', '동현', '수빈'
    ];

    childNames.forEach(name => {
      db.run(`INSERT OR IGNORE INTO child_names (name) VALUES (?)`, [name]);
    });
  }

  // 매력도 계산 (원본 알고리즘 구현)
  calculateCompatibility(player1Virtues, player2Virtues) {
    if (!player1Virtues || !player2Virtues) return 0;
    
    let totalPoint = 1;
    let point = 1;
    
    for (let i = 0; i < this.virtues.length - 1; i++) {
      totalPoint *= (i + 2);
    }
    
    for (let i = 0; i < this.virtues.length - 1; i++) {
      const minus = this.factorial(this.virtues.length - i - 1);
      const bingo = player1Virtues.indexOf(player2Virtues[i]);
      point -= minus * bingo;
    }
    
    return Math.floor((point / totalPoint) * 100);
  }

  factorial(n) {
    let result = 1;
    for (let i = 1; i <= n; i++) {
      result *= i;
    }
    return result;
  }

  // 게임 액션 처리
  async processAction(playerId, action, data = {}) {
    return new Promise((resolve, reject) => {
      db.get('SELECT * FROM players WHERE id = ?', [playerId], (err, player) => {
        if (err) return reject(err);
        if (!player) return reject(new Error('플레이어를 찾을 수 없습니다'));

        this.executeAction(player, action, data).then(resolve).catch(reject);
      });
    });
  }

  async executeAction(player, action, data) {
    switch (action) {
      case 'cheer':
        return await this.cheerPlayer(player);
      case 'work':
        return await this.workPlayer(player);
      case 'shop':
        return await this.shopPlayer(player, data.itemId);
      case 'find_lover':
        return await this.findLover(player);
      case 'date':
        return await this.datePlayer(player, data.partnerId);
      case 'marry':
        return await this.marryPlayer(player, data.partnerId);
      case 'pet_care':
        return await this.petCare(player);
      default:
        return { success: false, message: '알 수 없는 액션입니다' };
    }
  }

  async cheerPlayer(player) {
    const now = new Date();
    const lastCheer = new Date(player.last_cheer);
    const hoursDiff = (now - lastCheer) / (1000 * 60 * 60);

    if (hoursDiff < 2) {
      return { success: false, message: '격려한지 얼마되지 않았습니다' };
    }

    const dice = Math.floor(Math.random() * 3);
    const newFaceState = Math.min(player.face_state + dice, 5);
    
    return new Promise((resolve) => {
      db.run('UPDATE players SET face_state = ?, last_cheer = CURRENT_TIMESTAMP WHERE id = ?', 
             [newFaceState, player.id], (err) => {
        if (err) return resolve({ success: false, message: '데이터베이스 오류' });

        const messages = [
          '그다지 격려를 하지 못한 것 같습니다',
          '조금 기운이 난 것 같습니다', 
          '기운을 많이 차린 것 같습니다'
        ];

        this.addLog(player.id, 'cheer', messages[dice]);

        resolve({
          success: true,
          message: messages[dice],
          faceState: newFaceState
        });
      });
    });
  }

  async workPlayer(player) {
    const now = new Date();
    const jobStartTime = new Date(player.job_start_time);
    const hoursDiff = (now - jobStartTime) / (1000 * 60 * 60);

    if (hoursDiff < 24) {
      return { success: false, message: '아직 일할 시간이 되지 않았습니다' };
    }

    return new Promise((resolve) => {
      db.get('SELECT * FROM jobs WHERE name = ?', [player.job], (err, job) => {
        if (err || !job) {
          return resolve({ success: false, message: '직업 정보를 찾을 수 없습니다' });
        }

        const salary = job.salary + (job.salary * job.promotion_rate * player.job_level);
        
        // 승진 확률
        if (Math.random() * 100 <= job.promotion_rate * 10 && player.job_level < job.max_level) {
          const newJobLevel = player.job_level + 1;
          db.run('UPDATE players SET job_level = ?, money = money + ?, job_start_time = CURRENT_TIMESTAMP WHERE id = ?',
                 [newJobLevel, salary, player.id], (err) => {
            if (err) return resolve({ success: false, message: '데이터베이스 오류' });

            this.addLog(player.id, 'work', `${job.name}로 승진했습니다! ${salary}G를 받았습니다`);
            
            resolve({
              success: true,
              message: `${job.name}로 승진했습니다! ${salary}G를 받았습니다`,
              money: player.money + salary,
              jobLevel: newJobLevel
            });
          });
        } else {
          db.run('UPDATE players SET money = money + ?, job_start_time = CURRENT_TIMESTAMP WHERE id = ?',
                 [salary, player.id], (err) => {
            if (err) return resolve({ success: false, message: '데이터베이스 오류' });

            this.addLog(player.id, 'work', `${salary}G의 수입이 있었습니다`);
            
            resolve({
              success: true,
              message: `${salary}G의 수입이 있었습니다`,
              money: player.money + salary
            });
          });
        }
      });
    });
  }

  async findLover(player) {
    const now = new Date();
    const lastLoveCheck = new Date(player.last_love_check);
    const hoursDiff = (now - lastLoveCheck) / (1000 * 60 * 60);

    if (hoursDiff < 1) {
      return { success: false, message: '아직 연인을 찾을 시간이 되지 않았습니다' };
    }

    return new Promise((resolve) => {
      db.all('SELECT * FROM players WHERE id != ? AND gender != ? AND married_to IS NULL', 
             [player.id, player.gender], (err, candidates) => {
        if (err) return resolve({ success: false, message: '데이터베이스 오류' });
        
        if (candidates.length === 0) {
          return resolve({ success: false, message: '적합한 상대를 찾을 수 없습니다' });
        }

        const candidate = candidates[Math.floor(Math.random() * candidates.length)];
        const playerVirtues = JSON.parse(player.virtues || '[]');
        const candidateVirtues = JSON.parse(candidate.virtues || '[]');
        
        const compatibility = this.calculateCompatibility(playerVirtues, candidateVirtues);
        
        if (compatibility >= 50) {
          // 연인 관계 성립
          const lovers = JSON.parse(player.lovers || '[]');
          lovers.push({
            id: candidate.id,
            name: candidate.name,
            lovePoint: compatibility,
            startTime: new Date().toISOString()
          });
          
          db.run('UPDATE players SET lovers = ?, last_love_check = CURRENT_TIMESTAMP WHERE id = ?', 
                 [JSON.stringify(lovers), player.id], (err) => {
            if (err) return resolve({ success: false, message: '데이터베이스 오류' });

            this.addLog(player.id, 'find_lover', `${candidate.name}과 연인이 되었습니다!`);
            this.addNews(`${player.name}과 ${candidate.name}이 연인이 되었습니다!`);
            
            resolve({
              success: true,
              message: `${candidate.name}과 연인이 되었습니다!`,
              lover: candidate,
              compatibility: compatibility
            });
          });
        } else {
          db.run('UPDATE players SET last_love_check = CURRENT_TIMESTAMP WHERE id = ?', 
                 [player.id], (err) => {
            if (err) return resolve({ success: false, message: '데이터베이스 오류' });

            this.addLog(player.id, 'find_lover', `${candidate.name}에게 차였습니다...`);
            
            resolve({
              success: false,
              message: `${candidate.name}에게 차였습니다...`,
              compatibility: compatibility
            });
          });
        }
      });
    });
  }

  async shopPlayer(player, itemId) {
    return new Promise((resolve) => {
      db.get('SELECT * FROM items WHERE id = ?', [itemId], (err, item) => {
        if (err || !item) {
          return resolve({ success: false, message: '아이템을 찾을 수 없습니다' });
        }

        if (player.money < item.price) {
          return resolve({ success: false, message: '돈이 부족합니다' });
        }

        const items = JSON.parse(player.items || '[]');
        items.push({
          id: item.id,
          name: item.name,
          category: item.category,
          purchaseTime: new Date().toISOString()
        });

        db.run('UPDATE players SET items = ?, money = money - ? WHERE id = ?',
               [JSON.stringify(items), item.price, player.id], (err) => {
          if (err) return resolve({ success: false, message: '데이터베이스 오류' });

          this.addLog(player.id, 'shop', `${item.name}을(를) 구매했습니다`);
          
          resolve({
            success: true,
            message: `${item.name}을(를) 구매했습니다`,
            money: player.money - item.price
          });
        });
      });
    });
  }

  async petCare(player) {
    const pet = JSON.parse(player.pet || '{}');
    
    if (!pet.name) {
      return { success: false, message: '애완동물이 없습니다' };
    }

    const items = JSON.parse(player.items || '[]');
    const petFood = items.find(item => item.category === 'F');
    
    if (!petFood) {
      return { success: false, message: '애완동물 먹이가 없습니다' };
    }

    // 먹이 제거
    const updatedItems = items.filter(item => item.id !== petFood.id);
    
    return new Promise((resolve) => {
      db.run('UPDATE players SET items = ? WHERE id = ?',
             [JSON.stringify(updatedItems), player.id], (err) => {
        if (err) return resolve({ success: false, message: '데이터베이스 오류' });

        this.addLog(player.id, 'pet_care', `${pet.name}에게 먹이를 주었습니다`);
        
        resolve({
          success: true,
          message: `${pet.name}에게 먹이를 주었습니다`,
          petHappiness: Math.min((pet.happiness || 0) + 1, 5)
        });
      });
    });
  }

  // 로그 추가
  addLog(playerId, action, message) {
    db.run('INSERT INTO game_logs (player_id, action, message) VALUES (?, ?, ?)',
           [playerId, action, message]);
  }

  // 뉴스 추가
  addNews(message) {
    db.run('INSERT INTO news (message) VALUES (?)', [message]);
  }

  // 직업 변경
  async changeJob(playerId, jobId) {
    return new Promise((resolve) => {
      db.get('SELECT * FROM jobs WHERE id = ?', [jobId], (err, job) => {
        if (err || !job) {
          return resolve({ success: false, message: '직업을 찾을 수 없습니다' });
        }

        db.get('SELECT * FROM players WHERE id = ?', [playerId], (err, player) => {
          if (err || !player) {
            return resolve({ success: false, message: '플레이어를 찾을 수 없습니다' });
          }

          // 성별 제한 확인
          if (job.gender_requirement !== 2 && job.gender_requirement !== player.gender) {
            return resolve({ success: false, message: '성별 제한으로 해당 직업을 선택할 수 없습니다' });
          }

          db.run('UPDATE players SET job = ?, job_level = 0, job_start_time = CURRENT_TIMESTAMP WHERE id = ?',
                 [job.name, playerId], (err) => {
            if (err) return resolve({ success: false, message: '데이터베이스 오류' });

            this.addLog(playerId, 'change_job', `${job.name}으로 전직했습니다`);
            
            resolve({
              success: true,
              message: `${job.name}으로 전직했습니다`,
              job: job.name,
              jobLevel: 0
            });
          });
        });
      });
    });
  }
}

const gameLogic = new GameLogic();

// API 라우트
app.post('/api/register', async (req, res) => {
  const { username, password, name, gender, virtues } = req.body;
  
  // 간단한 검증
  if (!username || !password || !name || gender === undefined) {
    return res.status(400).json({ error: '필수 정보가 누락되었습니다' });
  }

  try {
    // 비밀번호 해시화
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // 기본 매력도 설정 (랜덤)
    const defaultVirtues = virtues || shuffleArray([...gameLogic.virtues]);
    
    db.run('INSERT INTO players (username, password, name, gender, virtues) VALUES (?, ?, ?, ?, ?)',
           [username, hashedPassword, name, gender, JSON.stringify(defaultVirtues)], function(err) {
      if (err) {
        if (err.message.includes('UNIQUE constraint failed')) {
          return res.status(400).json({ error: '이미 존재하는 사용자명입니다' });
        }
        return res.status(500).json({ error: '서버 오류가 발생했습니다' });
      }
      
      res.json({ success: true, playerId: this.lastID });
    });
  } catch (error) {
    res.status(500).json({ error: '서버 오류가 발생했습니다' });
  }
});

app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  
  db.get('SELECT * FROM players WHERE username = ?', [username], async (err, player) => {
    if (err) return res.status(500).json({ error: '서버 오류가 발생했습니다' });
    if (!player) return res.status(401).json({ error: '로그인 정보가 올바르지 않습니다' });
    
    try {
      const isValidPassword = await bcrypt.compare(password, player.password);
      if (!isValidPassword) {
        return res.status(401).json({ error: '로그인 정보가 올바르지 않습니다' });
      }
      
      // JWT 토큰 생성
      const token = jwt.sign({ id: player.id, username: player.username }, JWT_SECRET, { expiresIn: '24h' });
      
      res.json({ 
        success: true, 
        token,
        player: {
          id: player.id,
          username: player.username,
          name: player.name,
          gender: player.gender,
          age: player.age,
          money: player.money,
          job: player.job,
          job_level: player.job_level,
          face_state: player.face_state,
          virtues: JSON.parse(player.virtues || '[]'),
          lovers: JSON.parse(player.lovers || '[]'),
          items: JSON.parse(player.items || '[]'),
          pet: JSON.parse(player.pet || '{}'),
          children: JSON.parse(player.children || '[]'),
          married_to: player.married_to,
          pregnant: player.pregnant
        }
      });
    } catch (error) {
      res.status(500).json({ error: '서버 오류가 발생했습니다' });
    }
  });
});

// JWT 미들웨어
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: '토큰이 필요합니다' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: '유효하지 않은 토큰입니다' });
    req.user = user;
    next();
  });
};

app.post('/api/action/:playerId', authenticateToken, async (req, res) => {
  const { playerId } = req.params;
  const { action, data } = req.body;
  
  // 토큰의 사용자 ID와 요청된 플레이어 ID가 일치하는지 확인
  if (req.user.id != playerId) {
    return res.status(403).json({ error: '권한이 없습니다' });
  }
  
  try {
    const result = await gameLogic.processAction(playerId, action, data);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/players', (req, res) => {
  db.all(`SELECT id, name, gender, age, money, job, job_level, face_state, 
                 lovers, married_to, pregnant, created_at 
          FROM players ORDER BY id`, (err, players) => {
    if (err) return res.status(500).json({ error: '서버 오류가 발생했습니다' });
    
    const processedPlayers = players.map(player => ({
      ...player,
      lovers: JSON.parse(player.lovers || '[]'),
      faceEmoji: gameLogic.faceEmojis[player.face_state] || '😐'
    }));
    
    res.json(processedPlayers);
  });
});

app.get('/api/player/:id', (req, res) => {
  const { id } = req.params;
  
  db.get('SELECT * FROM players WHERE id = ?', [id], (err, player) => {
    if (err) return res.status(500).json({ error: '서버 오류가 발생했습니다' });
    if (!player) return res.status(404).json({ error: '플레이어를 찾을 수 없습니다' });
    
    const processedPlayer = {
      ...player,
      virtues: JSON.parse(player.virtues || '[]'),
      lovers: JSON.parse(player.lovers || '[]'),
      items: JSON.parse(player.items || '[]'),
      pet: JSON.parse(player.pet || '{}'),
      children: JSON.parse(player.children || '[]'),
      faceEmoji: gameLogic.faceEmojis[player.face_state] || '😐'
    };
    
    res.json(processedPlayer);
  });
});

app.get('/api/logs/:playerId', authenticateToken, (req, res) => {
  const { playerId } = req.params;
  
  if (req.user.id != playerId) {
    return res.status(403).json({ error: '권한이 없습니다' });
  }
  
  db.all('SELECT * FROM game_logs WHERE player_id = ? ORDER BY created_at DESC LIMIT 20', 
         [playerId], (err, logs) => {
    if (err) return res.status(500).json({ error: '서버 오류가 발생했습니다' });
    res.json(logs);
  });
});

app.get('/api/news', (req, res) => {
  db.all('SELECT * FROM news ORDER BY created_at DESC LIMIT 20', (err, news) => {
    if (err) return res.status(500).json({ error: '서버 오류가 발생했습니다' });
    res.json(news);
  });
});

app.get('/api/items', (req, res) => {
  db.all('SELECT * FROM items ORDER BY category, price', (err, items) => {
    if (err) return res.status(500).json({ error: '서버 오류가 발생했습니다' });
    res.json(items);
  });
});

app.get('/api/jobs', (req, res) => {
  db.all('SELECT * FROM jobs ORDER BY name', (err, jobs) => {
    if (err) return res.status(500).json({ error: '서버 오류가 발생했습니다' });
    res.json(jobs);
  });
});

app.post('/api/change-job/:playerId', authenticateToken, async (req, res) => {
  const { playerId } = req.params;
  const { jobId } = req.body;
  
  if (req.user.id != playerId) {
    return res.status(403).json({ error: '권한이 없습니다' });
  }
  
  try {
    const result = await gameLogic.changeJob(playerId, jobId);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 유틸리티 함수들
function shuffleArray(array) {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// 정적 파일 서빙
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Vercel 배포를 위한 핸들러
const handler = app;

app.listen(PORT, () => {
  console.log(`🎮 PeoPle 게임 서버가 포트 ${PORT}에서 실행 중입니다!`);
  console.log(`🌐 http://localhost:${PORT} 에서 게임을 즐기세요!`);
  console.log(`👥 친구들과 함께 즐겨보세요!`);
});

module.exports = handler;
