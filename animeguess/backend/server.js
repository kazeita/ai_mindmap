const { MongoClient } = require('mongodb');
const process = require('process');

const uri = "mongodb://127.0.0.1:27017";
const { pens } = require('./personalities.js')
const express = require('express');
var http = require('http');
var https = require('https');
var fs = require('fs');

const privateKey = fs.readFileSync('sslcert/private.key', 'utf8');
const certificate = fs.readFileSync('sslcert/certificate.crt', 'utf8');

var credentials = { key: privateKey, cert: certificate };

const app = express();

var httpServer = http.createServer(app);
var httpsServer = https.createServer(credentials, app);

httpServer.listen(6789);
httpsServer.listen(6790);
console.log('Listening on port 6789/6790')

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(function (req, res, next) {
    const allowedOrigins = ['https://animeguess.com', 'http://animeguess.com', 'http://thanso.animeguess.com', 'https://thanso.animeguess.com', 'http://localhost:3000'];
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

process.on('uncaughtException', function (err) {
    console.log('Caught exception: ', err);
  });

app.get('/api/getPens', async (req, res) => {
    var penLst = await getPens();
    res.send(penLst);
});

app.get('/api/getPensByStack', async (req, res) => {
    var stack_size = 30;
    var penLst = await getPensByStack(stack_size);
    res.send(penLst);
});

app.get('/api/getBackup', async (req, res) => {
    var penLst = await getBackupPens();
    res.send(penLst);
});

app.get('/api/handlePens', async (req, res) => {
    var penLst = await getPens();
    penLst = await handlePens(penLst);
    await updatePens(penLst);
    res.send(penLst);
});

app.post('/api/changeLikedCount', async (req, res) => {
    var body = req.body;
    var name = body.name;
    var amount = 1;
    if (body.amount == -1)
        amount = -1;

    MongoClient.connect(uri, async function (err, db) {
        try {
            var dbo = db.db("AnimeGuess");
            if (err)
                console.log(err);
            let collection = dbo.collection('pens');
            var pen = await collection.findOne({ name: name });
            if (amount == -1 && pen.liked_count == 0) {
                res.send({ status: 'Cannot downvote 0' });
                return false;
            }
            var results = await collection.findOneAndUpdate({ name: name }, { $inc: { "liked_count": amount } }, { returnNewDocument: true });
            console.log(results);
            if (results.name != null)
                res.send({ status: 'ok' });
            else
                res.send({ status: 'failed' });
        } catch (err) {
            console.log(err);
        }
    });
});


// app.get('/api/deletePens', async (req, res) => {
//     var results = await deletePens();
//     res.send(results);
// });

app.post('/api/world', (req, res) => {
    console.log(req.body);
    res.send(
        `I received your POST request. This is what you sent me: ${req.body.post}`,
    );
});

async function getPensByStack(stack_size) {
    const client = await MongoClient.connect(uri, { useNewUrlParser: true })
        .catch(err => { console.log(err); });

    if (!client) {
        return;
    }

    try {
        const db = client.db("AnimeGuess");
        let collection = db.collection('pens');
        let penLst = await collection.find().limit(stack_size).toArray();
        if (penLst != null && penLst.length != 0) {
            return penLst;
        }
        else
            return null

    } catch (err) {

        console.log(err);
    } finally {

        client.close();
    }
}

async function getPens() {
    const client = await MongoClient.connect(uri, { useNewUrlParser: true })
        .catch(err => { console.log(err); });

    if (!client) {
        return;
    }

    try {
        const db = client.db("AnimeGuess");
        let collection = db.collection('pens');
        let penLst = await collection.find().toArray();
        if (penLst != null && penLst.length != 0) {
            return penLst;
        }
        else
            return null

    } catch (err) {

        console.log(err);
    } finally {

        client.close();
    }
}

async function updatePens(updated_pens) {
    MongoClient.connect(uri, async function (err, db) {
        if (err) throw err;
        var dbo = db.db("AnimeGuess");
        var backuped = await backup();
        if (backuped) {
            var results = await deletePens();

            // console.log(updated_pens);
            setTimeout(async () => {
                await dbo.collection("pens").insertMany(updated_pens, function (err, res) {
                    if (err) throw err;
                    console.log('insert results: ', res);
                    db.close();
                }
                );
            }, 2000)
        }
    });
}

async function handlePens(penLst) {
    // penLst = penLst.map((x, index) => 
    // {
    //     x.liked_count = 0
    //     return x;
    // })
    var new_pens = pens.map(await function (new_pen) {
        new_pen.liked_count = 0;
        if (penLst != null && penLst.length != 0) {
            penLst.forEach((old_pen) => {
                if (new_pen.name == old_pen.name) {
                    new_pen.liked_count = old_pen.liked_count;
                }
            })
        }
        return new_pen;
    });
    return new_pens;
}


async function listDatabases(client) {
    databasesList = await client.db().admin().listDatabases();
    console.log("Databases:");
    databasesList.databases.forEach(db => console.log(` - ${db.name}`));
};

async function backup() {
    var penLst = await getPens();
    console.log('backup ', penLst)
    if (penLst != null && penLst.length != 0) {
        penLst = penLst.map(element => {
            delete element._id;
            return element;
        });
        MongoClient.connect(uri, async function (err, db) {
            if (err) throw err;
            var dbo = db.db("AnimeGuess");
            dbo.collection("pens_backup").insertMany(penLst, function (err, res) {
                if (err) throw err;
                console.log("backup-ed twisted personalities");
                db.close();
            });
        });
    }
    return true;
}

async function deletePens() {
    MongoClient.connect(uri, async function (err, db) {
        if (err) throw err;
        var dbo = db.db("AnimeGuess");
        var results = await dbo.collection("pens").deleteMany({});
        return results;
    });
}

async function getBackupPens() {
    const client = await MongoClient.connect(uri, { useNewUrlParser: true })
        .catch(err => { console.log(err); });

    if (!client) {
        return;
    }

    try {
        const db = client.db("AnimeGuess");
        let collection = db.collection('pens_backup');
        let penLst = await collection.find().toArray();
        if (penLst != null && penLst.length != 0) {
            return penLst;
        }
        else
            return null

    } catch (err) {

        console.log(err);
    } finally {

        client.close();
    }
}


// Numerology


var mysql = require('mysql')
var connection = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'bangl0li',
    database: 'nume',
    charset: 'UTF8MB4_GENERAL_CI'
})

connection.query(
    // "SET character_set_client='utf8mb4' "
    //     + "SET character_set_connection='utf8mb4' "
    //     + 
    "SET character_set_results='utf8mb4' "
);

connection.query(
    "SET character_set_client='utf8mb4' "
);

connection.query(
    "SET character_set_connection='utf8mb4' "
);


connection.query(
    "SET character_set_server='utf8mb4' "
);


connection.query(
    "SET character_set_server='utf8mb4' "
);

connection.query('SHOW VARIABLES LIKE "character_set%"', function (err, res, d) {
    console.log(res);
});

app.post('/apinume/getProfiles', async (req, res) => {
    connection.query(`SELECT * FROM profiles`, function (err, rows, fields) {
        // if (err) return reject(err)
        resolve(rows[0]);
    })
});

// app.post('/apinume/testInsert', async (req, res) => {
//     const number_lst = [1,2,3,4,5,6,7,8,9,11,22,33]
//     const list = [{
//         label: "Đường Đời",
//         dbName: "DuongDoi"
//     },    
//     {
//         label: "Sứ Mệnh",
//         dbName: "SuMenh"
//     },    
//     {
//         label: "CSKN ĐĐ-SM",
//         dbName: "DuongDoiSuMenh"
//     },
//     {
//         label: "Linh Hồn",
//         dbName: "NoiTam"
//     },    
//     {
//         label: "Số Ngày Sinh",
//         dbName: "SoNgaySinh"
//     },
//         {
//         label: "Số Cân Bằng",
//         dbName: "SoCanBang"
//     },
//     {
//         label: "Nhân Cách",
//         dbName: "NhanCach"
//     },    
//     {
//         label: "CSKN LH-NC",
//         dbName: "NoiTamNhanCach"
//     },    
//     {
//         label: "Trưởng Thành",
//         dbName: "TruongThanh"
//     },
    
//     {
//         label: "Chặng Đường Đời Đỉnh 1",
//         dbName: "ChangDuongDoiDinh1"
//     },
//     {
//         label: "Chặng Đường Đời Đỉnh 2",
//         dbName: "ChangDuongDoiDinh2"
//     },
//     {
//         label: "Chặng Đường Đời Đỉnh 3",
//         dbName: "ChangDuongDoiDinh3"
//     },
//     {
//         label: "Chặng Đường Đời Đỉnh 4",
//         dbName: "ChangDuongDoiDinh4"
//     },
//     {
//         label: "Chỉ Số Thách Thức",
//         dbName: "ChiSoThachThuc"
//     },    
//     {
//         label: "Số thiếu",
//         dbName: "SoBoSung"
//     },
//     {
//         label: "Sức Mạnh Tiềm Thức",
//         dbName: "SucManhTiemThuc"
//     },
//     {
//         label: "Tư Duy Lý Trí",
//         dbName: "TuDuyLyTri"
//     },
//     {
//         label: "Thái Độ",
//         dbName: "ThaiDo"
//     },
//     {
//         label: "Đam Mê",
//         dbName: "NoiCam"
//     },
//     {
//         label: "Số Lặp",
//         dbName: "SoLap"
//     },
//     {
//         label: "Chỉ số Năm cá nhân",
//         dbName: "ChiSoNamCaNhan"
//     },
//     {
//         label: "Chỉ Số Tháng Cá nhân",
//         dbName: "ChiSoThang"
//     },
//     {
//         label: "Chỉ Số Ngày Cá Nhân",
//         dbName: "ChiSoNgay"
//     }]


//     // const list = [
//     //     {
//     //         label: "Chỉ Số Tháng",
//     //         dbName: "ChiSoThang"
//     //     },
//     //     {
//     //         label: "Chỉ Số Thách Thức",
//     //         dbName: "ChiSoThachThuc"
//     //     },
//     //     {
//     //         label: "Số Cân Bằng",
//     //         dbName: "SoCanBang"
//     //     },
//     //     {
//     //         label: "Chỉ Số Ngày",
//     //         dbName: "ChiSoNgay"
//     //     },
//     // ]
//     await list.forEach(element => {
//         number_lst.forEach(item => {
//             connection.query(`SELECT * FROM profiles WHERE AttributeName = '${element.dbName}' AND AttributeID = '${item}'`, function (err, rows, fields) {
//                 if (err) throw err
//                 if (rows.length == 0)
//                     connection.query(`INSERT INTO profiles (AttributeName, AttributeID, Text) VALUES ('${element.dbName}', '${item}', N'${element.label} - Số ${item}'); `, function (err, rows, fields) {
//                         if (err) throw err
//                     })
//             })

//         })
//     })
//     res.send({ status: 1 })
// });

app.post('/apinume/test', async (req, res) => {
    const number_lst = [33]
    const list = [
    {
        label: "Nội Tâm",
        dbName: "NoiTam"
    },
    {
        label: "Nhân Cách",
        dbName: "NhanCach"
    },
    {
        label: "Thái Độ",
        dbName: "ThaiDo"
    },
    {
        label: "Nội Cảm",
        dbName: "NoiCam"
    },
    {
        label: "Số Ngày Sinh",
        dbName: "SoNgaySinh"
    },
    {
        label: "Số Lặp",
        dbName: "SoLap"
    },
    {
        label: "Trưởng Thành",
        dbName: "TruongThanh"
    },
    {
        label: "Chặng Đường Đời Đỉnh 1",
        dbName: "ChangDuongDoiDinh1"
    },
    {
        label: "Chặng Đường Đời Đỉnh 2",
        dbName: "ChangDuongDoiDinh2"
    },
    {
        label: "Chặng Đường Đời Đỉnh 3",
        dbName: "ChangDuongDoiDinh3"
    },
    {
        label: "Chặng Đường Đời Đỉnh 4",
        dbName: "ChangDuongDoiDinh4"
    },
    {
        label: "Số bổ sung",
        dbName: "SoBoSung"
    },
    {
        label: "CSKN NT-NC",
        dbName: "NoiTamNhanCach"
    },
    {
        label: "CSKN ĐĐ-SM",
        dbName: "DuongDoiSuMenh"
    },
    {
        label: "Chỉ số Năm cá nhân",
        dbName: "ChiSoNamCaNhan"
    },
    {
        label: "Chỉ Số Tháng",
        dbName: "ChiSoThang"
    }]

    // const list = [
    //     {
    //         label: "Chỉ Số Tháng",
    //         dbName: "ChiSoThang"
    //     },
    //     {
    //         label: "Chỉ Số Thách Thức",
    //         dbName: "ChiSoThachThuc"
    //     },
    //     {
    //         label: "Số Cân Bằng",
    //         dbName: "SoCanBang"
    //     },
    //     {
    //         label: "Chỉ Số Ngày",
    //         dbName: "ChiSoNgay"
    //     },
    // ]
    await list.forEach(element => {
        number_lst.forEach(item => {
            connection.query(`SELECT * FROM profiles WHERE AttributeName = '${element.dbName}' AND AttributeID = '${item}'`, function (err, rows, fields) {
                if (err) throw err
                console.log(rows);
            })

        })
    })
    res.send({ status: 1 })
});

// app.post('/apinume/testUpdate', async (req, res) => {
//     // connection.query(`UPDATE profiles SET Text = N'SỐ ĐƯỜNG ĐỜI “ 2 “ – NGƯỜI HOÀ GIẢI
//     // Số Đường đời “2” ứng với những người đang tìm kiếm sự tổng hòa trong cuộc sống. Họ có mặt ở đây để yêu và được yêu. Như âm nhạc mang đến hiệu ứng nhẹ nhàng, họ là người khoan dung. Nếu bạn cần ai đó đồng cảm, hãy tìm đến số “2”, vì họ thích những cái ôm và những nụ hôn. Họ cần và sẵn lòng trao cho nhau tình yêu và cảm xúc. Đến với họ khi ngã lòng, vì yêu thương trọn vẹn là lẽ sống tự nhiên của họ.
//     // Sô’ “2” là người hòa giải, họ giỏi giải quyết các xung đột và họ sẽ làm hết sức để tránh chúng.
//     // ĐƯỜNG ĐỜI SỐ 2: Người kết nốafwi
//     // Số 2 ở ngay sau số 1 – con số được cho là bản gốc hoàn hảo nhất trong tất cả các con số, chính vì vậy mà số 2 thường sẽ mang ý nghĩa trái ngược. Không như số 1 – con số của tính lãnh đạo và sự tự quyết, số 2 chính là con số dành cho sự hợp tác, làm việc nhóm và cùng nhau tồn tại.
//     // Hãy tưởng tượng trong một bộ phim điện ảnh, nếu số 1 là nam chính cao lớn và đẹp trai, thì số 2 sẽ là nam phụ/trợ thủ đắc lực với nhiều phẩm chất tốt đẹp mà chỉ riêng họ mới có được, tuy nhiên vẫn sẽ luôn trái ngược với nam chính trong mọi cảnh. Họ đúng là có những nét đặc trưng, nhưng hào quang của họ vẫn không bằng nam chính.
//     // Khi năng lượng của bạn rung động cùng tần số với năng lượng của số 2, bạn thường sẽ là người có khả năng hợp tác tốt, biết tuân thủ theo sự hướng dẫn từ người khác, ngoan ngoãn và có tài ngoại giao, hay nói ngắn gọn hơn thì là bạn là người chuyên giải quyết vấn đề, thích sự hòa giải và luôn hướng đến sự hòa giải.
//     // Số 2 luôn để ý tới người khác cũng như chính bản thân mình và luôn mong muốn thể hiện sự thân thiện, cảm thông và tế nhị. Nguồn năng lượng của số 2 mang tính âm và cuốn hút.
//     // Tài năng
//     // Hấp dẫn, biết cảm thông, giúp đỡ người khác, đằm thắm, dịu dàng, nội tâm cân bằng.
//     // Thử thách
//     // Quá hiểu rõ bản thân, sợ hãi, do dự, quá chi tiết, quá tận tâm.
//     // Mục tiêu cá nhân
//     // Những mối quan hệ thân tình, sự an toàn.
//     // Sợ hãi
//     // Những thay đổi bất ngờ, sự cô đơn, phạm sai lầm.
//     // ƯU ĐIỂM CỦA ĐƯỜNG ĐỜI SỐ 2:
//     // Người mang con số Đường đời 2 có khả năng trở thành một người hòa giải tốt. Sức mạnh của số 2 đến từ khả năng lắng nghe và thấu hiểu. Số 2 sắc sảo và nhạy cảm, đồng thời dễ dàng đồng cảm với người khác và thường đặt lợi ích của người khác lên trên lợi ích của mình. Số 2 thường có suy nghĩ sâu sắc, và luôn muốn tìm hiểu về những bí ẩn của cuộc sống và những khía cạnh phức tạp của cuộc đời.
//     // Số 2 có thể nhìn đời bằng con mắt công bằng và trung lập. Đặc điểm này khiến số 2 có thể nhìn bao quát được điểm tốt và xấu trong những quan điểm khác nhau ở mọi cuộc tranh luận. Đồng thời số 2 quan tâm tới người khác một cách thật lòng, suy nghĩ về người khác một cách tốt đẹp nhất, và mong muốn những điều tốt đẹp nhất cho người khác. Vì điều này mà nhiều người tìm đến số 2 để xin lời khuyên hoặc nhờ hòa giải. Khi hòa giải, số 2 thường có khả năng giải quyết xung đột một cách không thành kiến nhất, lắng nghe cả hai bên để tìm một con đường hợp tác chung.
//     // Số 2 có suy nghĩ và hành động rất cởi mở, có thể chấp nhận nhiều luồng tư tưởng, đồng thời cũng rất trung thực, khiêm tốn và nhã nhặn. Số 2 hơn những con số khác ở mọi hoạt động mang tính cộng đồng, vì có thể tiếp xúc và hòa đồng rất tốt. Phong cách ứng xử tế nhị và khéo léo là điểm nổi bật của số 2 trong các mối quan hệ, và nhờ vậy, số 2 không phải là người nắm vai trò lấn át hoặc chi phối một nhóm người mà là người bảo vệ sự hài hòa và hợp tác của nhóm. Ở vị trí lãnh đạo, số 2 không bao giờ đòi hỏi sự ca ngợi hoặc danh tiếng, thậm chí vẫn vui vẻ kể cả khi người khác dành lấy kết quả nỗ lực của mình. Dù không kiêu căng, tự phụ và cũng không chủ đích, số 2 lại thường thu hút được sự chú ý và có được danh tiếng nhờ họ khơi dậy được sự nhiệt tình và đem đến cảm hứng cho những người xung quanh.
//     // Người mang con số Đường đời 2 là những người chú trọng tới sự chi tiết. Họ rất kiên nhẫn, ghét phải gấp rút hoàn thành công việc và luôn tìm được thời điểm chính xác để giải quyết vấn đề. số 2 có tính dịu dàng, thích nghệ thuật, có óc tưởng tượng phong phú và lãng mạn. Phẩm chất của họ thiên về trí óc hơn là thể lực.
//     // Cách sống của số 2 thường tuân theo các thói quen. Số 2 có trực giác tốt, suy nghĩ cấp tiến, có lý tưởng và biết nhìn xa. Số 2 có tài ngoại giao nhờ biết sử dụng khả năng thuyết phục hơn là tìm mọi cách để đặt được mục đích của mình. Những rắc rối khó khăn được số 2 giải quyết một cách uyển chuyển và dựa nhiều vào tài ngoại giao hơn là sức mạnh tiền tài, địa vị. Số 2 sinh ra là để hỗ trợ, cộng tác và hòa hợp.
//     // •Bạn là người tìm kiếm sự tổng hòa trong cuộc sống. Bạn ở đây để yêu và được yêu, bạn thích những cái ôm và những nụ hôn.
//     // •Bạn đồng cảm với mọi người, sẵn sàng trao cho nhau tình yêu và cảm xúc tốt đẹp. Yêu thương trọn vẹn là lẽ sống tự nhiên của bạn.
//     // •Bạn là người hòa giải, giỏi trong giải quyết xung đột. Khi có mâu thuẫn rạn nứt trong cuộc sống thì bạn sẽ đến và hàn gắn nó lại.
//     // •Bạn có xu hướng tâm linh và trực giác mạnh mẽ.
//     // •Bạn không có nhu cầu trở nên nổi tiếng mà thường làm tốt bổn phận của mình. Bạn thích làm những nhà thiện nguyện ẩn danh, làm vì lòng tốt từ tận đáy lòng.
//     // NHƯỢC ĐIỂM CỦA ĐƯỜNG ĐỜI SỐ 2:
//     // Sự tinh tế và nhạy cảm của Số 2 vừa là điểm mạnh, vừa là điểm yếu bởi trong khi nó giúp số 2 hiểu và cảm thông được với người khác, nó cũng có thể khiến anh ta không vận dụng được hết năng lực của mình. Nó khiến số 2 nhút nhát, ngại đối đầu thực tế và không có tính quả quyết, khó đi đến quyết định. Nó khiến lòng tự tôn của số 2 vừa mỏng manh vừa dễ vỡ trước ánh mắt và những lời nhận xét tiêu cực của người khác. Vì dễ bị tổn thương, số 2 có khuynh hướng che dấu, không để lộ những suy nghĩ thầm kín và không dám nói lên ý kiến của mình.
//     // Một nhược điểm khác số 2 có thể có là thường chìm đắm trong những ảo mộng và nhập nhằng giữa lý tưởng, mơ mộng và thực tế. Số 2 có óc sáng tạo nhưng thiếu ý chí để thực hiện ý tưởng của mình. Nhiều người có con số Đường đời 2 khó phù hợp với thương trường và hợp với những môi trường hiền hòa, ít tính cạnh tranh. Số 2 cũng có thể quá nhạy cảm và khi làm việc nhóm số 2 gặp khó khăn để có được tiếng nói riêng.
//     // Số 2 thường có tài và là người chủ chốt trong một cộng việc nào đó, nhưng những nỗ lực của số 2 lại không mấy khi được tán thưởng bởi số 2 luôn sẵn lòng bước xuống bục vinh quang nếu điều đó là cần thiết. Tuy vậy, số 2 lại có khuynh hướng cảm thấy khó chịu và thất vọng trước những gì mình đã đạt được. Một mặt, số 2 khó thể hiện ý tưởng, quan điểm. Mặt khác, sự quan tâm và tính dễ cảm thông khiến số 2 thường đặt lợi ích của người khác lên trên lợi ích của mình. Sự thất vọng, giận dữ dồn nén lại từng chút một có thể khiến nhiều khi số 2 rất bi quan. Khi rơi vào trạng thái tiêu cực đó, số 2 dễ rơi vào trạng thái chán nản, thờ ơ, lãnh đạm khiến khó đạt được điều mình thực sự muốn.
//     // LỜI KHUYÊN DÀNH CHO ĐƯỜNG ĐỜI SỐ 2:
//     // Số 2 cần phát triển khả năng cảm thông và hòa giải, học cách nói lên quan điểm của mình trong giao tiếp và trong khi làm việc nhóm. Số 2 cũng cần học cách nhường ánh hào quang cho người khác và không để điều đó làm mình quá bận tâm. Với số 2, không chấp nhận chịu sự lãnh đạo của người khác và nhất quyết phải là người đứng đầu chỉ đem lại những bấp cập và sự không hiệu quả cho công việc.
//     // •Tình yêu là lẽ sống của bạn, nhưng mặt trái của nó là đôi lúc vì quá yêu thương làm bạn kiệt sức. Bạn chỉ có thể cho người khác khi bạn đủ đầy mà thôi. Học cách yêu thương bản thân đầu tiên sẽ giúp bạn cân bằng hơn.
//     // •Bạn hay có cảm giác “mắc nợ” người khác và bản thân cũng hay khó chịu khi bị từ chối. Bạn hay để ý người khác nói gì về mình. “Người ta nghĩ về tôi ra sao thì mặc” là một gợi ý hay cho người Số 2.
//     // •Bạn dễ tính nhưng khi nổi giận thì sẽ là thảm họa. Bạn dễ bị sợi dây tình cảm trói buộc. Và khi mất kiểm soát bạn dễ dàng quỵ ngã, nổi giận là thuốc độc giết chết bạn. Do đó bạn nên cẩn trọng trong việc thiết lập mối quan hệ với người khác.

//     // ' WHERE AttributeName = 'DuongDoi' AND AttributeID = 2 `, function (err, rows, fields) {
//     // })

//     // connection.query(`UPDATE profiles SET Text = N'Đường đời số 1 
//     // Mang năng lượng chủ đạo 1, bạn có tố chất lãnh đạo, quyết đoán và tiên phong. Bạn có thể trở thành người thủ lĩnh, dẫn đầu đội nhóm, công ty hoặc tổ chức với tinh thần hành động, sáng tạo và sẵn sàng cải cách. Bạn sẽ không ngừng tìm kiếm những giải pháp, hướng đi mới để đưa tổ chức, đội nhóm của bạn vươn lên dẫn đầu và về đích. Nếu là nhà sản xuất, bạn sẽ có xu hướng cải tiến sản phẩm sao cho có những tính năng mới, mang tính đột phá mà trên thị trường chưa bao giờ xuất hiện. Mong muốn cải cách, đột phá luôn nằm trong tâm trí bạn.
//     // Bạn là người kiên định. Bạn kiên định từ trong quan điểm cho tới mục tiêu. Nếu điều gì đã xác định là đúng, bạn sẽ bảo vệ đến cùng. Nếu đã chọn một mục tiêu nào đó, bạn sẽ như mũi tên, bay thằng tới đích. Với bạn, mục tiêu là quan trọng nhất, là tối thượng. Trong hành trình chinh phục mục tiêu, bạn luôn có tư duy tích cực và phát triển. Bạn sẽ tìm kiểm các giải pháp để đạt được mục tiêu, và không ngừng cho đến khi hoàn thành. Bạn ghét bàn lùi, ghét những người hay chậm chạp, lo lắng, ghét những người có phong cách tạo thêm vấn đề. Quan điểm của bạn là: hãy tập trung vào giải pháp chứ không tập trung vào vấn đề.
//     // Thần số học số 1 là năng lượng của thủ lĩnh, của người lãnh đạo. Bạn là người quảng đại, thích làm việc lớn, không chấp những việc nhỏ. Trong công việc, nếu vì công việc mà ai đó mắc phải lỗi lầm, bạn sẵn sàng bỏ qua. Nhưng bạn sẽ không chấp nhận những việc gây chậm tiến độ, không hướng tới mục tiêu hoặc cản trở người khác. Bạn sẵn sàng giúp đỡ, đầu tư cho những ý tưởng, giải pháp mang tính xây dựng và hướng tới đích. Bạn hào phóng cho những điều như thế.
//     // Là người thích được chiến thắng, và với tinh thần cạnh tranh mạnh mẽ, bạn thích các cuộc ganh đua và thi tài. Việc giành chiến thắng sẽ đem lại cho bạn sự thỏa mãn. Với cá tính và cái tôi lớn, bạn thích trở thành người giỏi nhất, người chiến thắng. Bạn cũng sẽ thường kể về thành tích của mình, hoặc thể hiện ra bằng cách nào đó. Điều này giúp bạn tận hưởng cảm giác chiến thắng.
//     // Trong công việc, bạn là người độc lập, tự chủ và không thích người khác can thiệp. Bạn có tính trách nhiệm cao, năng động, biết khai thác các nguồn lực để làm việc. Do đó, trong công việc, nếu đã nhận nhiệm vụ, bạn thường hoàn thành tốt. Hoặc khi đã hứa điều gi, bạn cũng hiếm khi sai lời. Nếu có khó khăn, bạn cũng muốn mình là người tự giải quyết. Nếu phải để người khác xử lý hộ vấn đề, bạn sẽ cảm thấy đó như một sự yếu đuối, thất bại. Bạn không thích như vậy. Mặt khác, bạn là người yêu cầu cao trong công việc, nghiêm khắc với bản thân.
//     // Điểm yếu của người có con số chủ đạo 1
//     // Người khác cảm thấy khó làm việc với bạn, nhưng nếu làm việc được, họ sẽ nhanh chóng trưởng thành. Thường điều gì bạn yêu cầu người khác làm, bạn sẽ luôn là người làm trước. Nếu trong công việc mà không đạt được mục tiêu, bạn thường đổ lỗi cho bản thân. Ngay cả khi kết quả công việc được mọi người đánh giá là tốt, bạn vẫn có thể cảm thấy chưa thỏa mãn, vì chưa được như mục tiêu ban đầu đề ra.
//     // Với năng lượng đặc biệt, có những khi bạn trở nên độc đoán, ích kỷ và lấn át người khác. Bạn cũng có thể trở nên cáu kỉnh, giận dữ hoặc nổi loạn nếu bị ai đó công kích chỉ trích, chê bai. Bạn có thể tha thứ cho ai đó làm việc mà mắc lỗi, nhưng sẽ không tha thứ cho người phản bội. Khi đó, bạn có thể trở nên rất khắc nghiệt. [2]
//     // Với chỉ số chủ đạo là 1 trong thần số học, bạn nên hiểu rằng, đường đời của bạn là con đường của sự tự do, tự chủ, độc lập và thủ lĩnh. Có nghĩa là trong bất kỳ công việc gì bạn làm, bạn hãy tự chủ, quyết định và dẫn dắt người khác. Hãy đấu tranh và bảo vệ điều đó cho bạn. Nếu ai lấy mất đi điều này, nghĩa là họ đang kéo bạn ra khỏi con đường của bạn. Hãy giữ lấy con đường của bạn, vì khi đó bạn sẽ được là chính mình, được thỏa mãn và hạnh phúc.
//     // Bài học cho con số chủ đạo 1
//     // Bài học của bạn trong cuộc đời là học được ý nghĩa thực sự của sự tự do, độc lập và thủ lĩnh. Khi hoàn thành được bài học đó, bạn sẽ thấy cuộc sống thật nhẹ nhàng.    
//     // ' WHERE AttributeName = 'DuongDoi' AND AttributeID = 1 `, function (err, rows, fields) {
//     // })
//     // res.send({status: 1})
// });

app.post('/apinume/updateProfile', async (req, res) => {
    var body = req.body;
    var AttributeName = body.AttributeName;
    var AttributeID = body.AttributeID;
    var new_text = body.new_text;
    var date = new Date();
    connection.query(`UPDATE profiles SET Text = N'${new_text}', UpdateTime = '${date.toISOString().split('T')[0]} ${date.toTimeString().split(' ')[0]}' WHERE AttributeName = '${AttributeName}' AND AttributeID = '${AttributeID}' `, function (err, rows, fields) {
        if (err) throw err
        console.log('update:', rows);
    })

    res.send({ status: 1 })
});

app.post('/apinume/checkpassword', async (req, res) => {
    var body = req.body;
    if (body.password == 'phukhanhngoc')
        res.send({ status: 1 })
    else
        res.send({ status: "Steins; Gate does not exist" })
});


app.post('/apinume/getProfilesByAttribute', async (req, res) => {
    var body = req.body;
    Promise.all(body.map(async (item) => {
        return await getProfileByAttributes(item)
    })).then((profileLst) => res.send(profileLst))
});

app.post('/apinume/getProfilesByAttributeName', async (req, res) => {
    var body = req.body;
    var AttributeName = body.AttributeName;
    var results = await getProfileByAttributeName(AttributeName);
    res.send(results);
});

async function getProfileByAttributes(info) {
    return new Promise(function (resolve, reject) {
        var AttributeName = info.AttributeName;
        var AttributeID = info.AttributeID;
        connection.query(`SELECT * FROM profiles WHERE AttributeName = '${AttributeName}' AND AttributeID = '${AttributeID}' `, function (err, rows, fields) {
            // if (err) return reject(err)
            resolve(rows[0]);
        })
    })
}

async function getProfileByAttributeName(AttributeName) {
    return new Promise(function (resolve, reject) {
        connection.query(`SELECT * FROM profiles WHERE AttributeName = '${AttributeName}' `, function (err, rows, fields) {
            // if (err) return reject(err)
            resolve(rows);
        })
    })
}

app.post('/apinume/updateProfileByAttribute', async (req, res) => {
    var body = req.body;
    var info = body.info;
    var AttributeName = info.AttributeName;
    var AttributeID = info.AttributeID;
    connection.connect()
    connection.query(`SELECT * FROM profiles WHERE AttributeName = ${AttributeName} AND AttributeID = ${AttributeID} `, function (err, rows, fields) {
        // if (err) throw err
        profileLst.push(rows[0]);
    })
    connection.end()
    res.send(profileLst);
});
