const { MongoClient } = require('mongodb');
const express = require('express');
var http = require('http');
var https = require('https');
var fs = require('fs');

const privateKey  = fs.readFileSync('sslcert/private.key', 'utf8');
const certificate = fs.readFileSync('sslcert/certificate.crt', 'utf8');

var credentials = {key: privateKey, cert: certificate};

const app = express();

var httpServer = http.createServer(app);
var httpsServer = https.createServer(credentials, app);

httpsServer.listen(10001);
console.log('Listening on port 10001')

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(function (req, res, next) {
    const allowedOrigins = ['https://netlify.com','https://animeguess.com','http://animeguess.com', 'http://localhost:3000'];
    const origin = req.headers.origin;
    if (allowedOrigins.includes(origin)) {
         res.setHeader('Access-Control-Allow-Origin', origin);
    }
    // Request methods you wish to allow
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, PATCH, DELETE');

    // Request headers you wish to allow
    res.setHeader('Access-Control-Allow-Headers', 'X-Requested-With,content-type');

    // Set to true if you need the website to include cookies in the requests sent
    // to the API (e.g. in case you use sessions)
    res.setHeader('Access-Control-Allow-Credentials', true);

    // Pass to next layer of middleware
    next();
});

var mysql = require('mysql')
var connection = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'bangl0li',
  database: 'nume'
})

app.get('/apinume/getProfilesByAttribute', async (req, res) => {
    var body = req.body;
    var infoLst = body.infoLst;
    var profileLst = [];
    infoLst.forEach((info) => {
        var AttributeName = info.AttributeName;
        var AttributeID = info.AttributeID;
        
        connection.connect()

        connection.query(`SELECT * FROM profiles WHERE AttributeName = ${AttributeName} AND AttributeID = ${AttributeID} `, function (err, rows, fields) {
        if (err) throw err
        profileLst.push(rows[0]);
        })
        connection.end()    
    })

    res.send(profileLst);
});

app.post('/apinume/updateProfileByAttribute', async (req, res) => {
    var body = req.body;
    var info = body.info;
    var AttributeName = info.AttributeName;
    var AttributeID = info.AttributeID;    
    connection.connect()
    connection.query(`SELECT * FROM profiles WHERE AttributeName = ${AttributeName} AND AttributeID = ${AttributeID} `, function (err, rows, fields) {
    if (err) throw err
    profileLst.push(rows[0]);
    })
    connection.end()    
res.send(profileLst);
});
